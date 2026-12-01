const $ = id => document.getElementById(id);
const DBKEY='shiftpay-data-v1';
const DAYS=['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado'];
let data={employers:[],shifts:[],payments:[]};
let editingEmployerId=null;

const uid=()=>crypto.randomUUID?crypto.randomUUID():String(Date.now())+Math.random();
const money=(n,c='DKK')=>new Intl.NumberFormat('es-ES',{style:'currency',currency:c,maximumFractionDigits:2}).format(n||0);
const dateFmt=s=>new Date(s+'T12:00:00').toLocaleDateString('es-ES',{day:'2-digit',month:'2-digit',year:'numeric'});
function save(){localStorage.setItem(DBKEY,JSON.stringify(data));render();}
function load(){try{const d=JSON.parse(localStorage.getItem(DBKEY)||'null');if(d)data=d;}catch(e){console.error(e)} if(!data.employers.length){data.employers=[defaultNetto()];save();}render();}
function defaultNetto(){
 const rates=[];
 for(let day=1;day<=5;day++){rates.push({day,start:'00:00',end:'18:00',rate:173},{day,start:'18:00',end:'24:00',rate:207});}
 rates.push({day:6,start:'00:00',end:'24:00',rate:203},{day:0,start:'00:00',end:'24:00',rate:239});
 return {id:uid(),name:'Netto / Vi-kar',currency:'DKK',breakMinutes:36,deduction:8,tax:35,rates};
}
function timeToMin(t){const [h,m]=t.split(':').map(Number);return h*60+m;}
function calcShift(s){
 const emp=data.employers.find(e=>e.id===s.employerId);if(!emp)return null;
 const start=new Date(s.date+'T'+s.start+':00'),end=new Date(s.date+'T'+s.end+':00');
 if(end<=start)end.setDate(end.getDate()+1);
 const total=Math.round((end-start)/60000),br=Math.max(0,Number(s.breakMinutes)||0);
 if(total<=0||br>=total)return null;
 let grossBefore=0;
 for(let i=0;i<total;i++){
  const t=new Date(start.getTime()+i*60000),day=t.getDay(),minute=t.getHours()*60+t.getMinutes();
  const rule=emp.rates.find(r=>r.day===day && minute>=timeToMin(r.start) && minute< (r.end==='24:00'?1440:timeToMin(r.end)));
  if(!rule)return {error:`Falta tarifa para ${DAYS[day]} a las ${t.toLocaleTimeString('es-ES',{hour:'2-digit',minute:'2-digit'})}`};
  grossBefore+=Number(rule.rate)/60;
 }
 // Proportional break deduction when the precise break time is not recorded.
 const paid=total-br,gross=grossBefore*(paid/total),ded=gross*emp.deduction/100,taxable=gross-ded,tax=taxable*emp.tax/100;
 return {emp,total,breakMinutes:br,paid,gross,firstDeduction:ded,tax,net:taxable-tax};
}
function totals(){
 let gross=0,net=0,mins=0;
 data.shifts.forEach(s=>{const c=calcShift(s);if(c&&!c.error){gross+=c.gross;net+=c.net;mins+=c.paid;}});
 return {gross,net,mins};
}
function render(){
 renderDashboard();renderShifts();renderEmployers();renderPayments();fillEmployerSelects();
}
function renderDashboard(){
 const t=totals();$('totalNet').textContent=money(t.net,'DKK');$('totalGross').textContent=money(t.gross,'DKK');$('totalHours').textContent=(t.mins/60).toFixed(1)+' h';
 const recent=[...data.shifts].sort((a,b)=>(b.date+b.start).localeCompare(a.date+a.start)).slice(0,5);
 $('recent').innerHTML=recent.length?recent.map(s=>{const c=calcShift(s),emp=data.employers.find(e=>e.id===s.employerId);return `<div class="listitem row"><div><b>${dateFmt(s.date)}</b><div class="muted">${esc(emp?.name||'Empleador')} · ${s.start}–${s.end}</div></div><div style="text-align:right"><b>${c&&!c.error?money(c.net,emp.currency):'Revisar tarifa'}</b><div class="muted">${c&&!c.error?(c.paid/60).toFixed(2)+' h':c?.error||''}</div></div></div>`}).join(''):'<p class="muted">Todavía no hay turnos registrados.</p>';
 $('employerSummary').innerHTML=data.employers.map(e=>`<div class="listitem row"><b>${esc(e.name)}</b><span class="pill">${esc(e.currency)}</span></div>`).join('')||'<p class="muted">Sin empleadores.</p>';
}
function renderShifts(){
 $('shiftList').innerHTML=[...data.shifts].sort((a,b)=>(b.date+b.start).localeCompare(a.date+a.start)).map(s=>{const c=calcShift(s),emp=data.employers.find(e=>e.id===s.employerId);return `<div class="listitem"><div class="row"><b>${dateFmt(s.date)} · ${s.start}–${s.end}</b><button class="danger" data-delete-shift="${s.id}">Eliminar</button></div><div class="muted">${esc(emp?.name||'Empleador')} · descanso ${s.breakMinutes} min</div><div class="row"><span>${c&&!c.error?(c.paid/60).toFixed(2)+' h pagadas':esc(c?.error||'Turno inválido')}</span><b>${c&&!c.error?money(c.net,emp.currency):'—'}</b></div></div>`}).join('')||'<p class="muted">No hay turnos cargados.</p>';
 document.querySelectorAll('[data-delete-shift]').forEach(b=>b.onclick=()=>{if(confirm('¿Eliminar este turno?')){data.shifts=data.shifts.filter(x=>x.id!==b.dataset.deleteShift);save();}});
}
function renderEmployers(){
 $('employerList').innerHTML=data.employers.map(e=>`<div class="card"><div class="row"><h3>${esc(e.name)}</h3><span class="pill">${esc(e.currency)}</span></div><p class="muted">Descanso ${e.breakMinutes} min · Deducción ${e.deduction}% · Impuesto ${e.tax}%</p><p class="notice">${e.rates.length} reglas tarifarias configuradas</p><div class="actions"><button class="secondary" data-edit-emp="${e.id}">Editar</button><button class="danger" data-delete-emp="${e.id}">Eliminar</button></div></div>`).join('')||'<p class="muted">Agrega tu primer empleador.</p>';
 document.querySelectorAll('[data-edit-emp]').forEach(b=>b.onclick=()=>openEmployer(b.dataset.editEmp));
 document.querySelectorAll('[data-delete-emp]').forEach(b=>b.onclick=()=>{const id=b.dataset.deleteEmp;if(data.shifts.some(s=>s.employerId===id)||data.payments.some(p=>p.employerId===id)){alert('No se puede eliminar: hay turnos o pagos asociados.');return;}if(confirm('¿Eliminar empleador?')){data.employers=data.employers.filter(e=>e.id!==id);save();}});
}
function renderPayments(){
 $('paymentList').innerHTML=[...data.payments].sort((a,b)=>(b.paidDate||'').localeCompare(a.paidDate||'')).map(p=>{const e=data.employers.find(x=>x.id===p.employerId);return `<div class="listitem"><b>${esc(e?.name||'Empleador')} · ${money(p.net,e?.currency||'DKK')} netos</b><div class="muted">Período ${dateFmt(p.periodStart)}–${dateFmt(p.periodEnd)} · Cobro ${p.paidDate?dateFmt(p.paidDate):'sin fecha'}</div><div class="muted">Bruto: ${money(p.gross,e?.currency||'DKK')}</div></div>`}).join('')||'<p class="muted">Todavía no registraste pagos.</p>';
}
function fillEmployerSelects(){
 for(const id of ['shiftEmployer','paymentEmployer'])$(id).innerHTML=data.employers.map(e=>`<option value="${e.id}">${esc(e.name)}</option>`).join('');
}
function esc(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function showTab(tab){document.querySelectorAll('main section').forEach(x=>x.classList.toggle('hidden',x.id!==tab));document.querySelectorAll('nav button').forEach(x=>x.classList.toggle('active',x.dataset.tab===tab));}
document.querySelectorAll('nav button').forEach(b=>b.onclick=()=>showTab(b.dataset.tab));
$('quickAdd').onclick=$('addShift').onclick=()=>{if(!data.employers.length){alert('Primero crea un empleador.');return;} $('shiftFormCard').classList.remove('hidden');$('shiftDate').value=new Date().toISOString().slice(0,10);$('shiftBreak').value=data.employers.find(e=>e.id===$('shiftEmployer').value)?.breakMinutes??36;showTab('shifts');};
$('cancelShift').onclick=()=>$('shiftFormCard').classList.add('hidden');
$('shiftEmployer').onchange=()=>{$('shiftBreak').value=data.employers.find(e=>e.id===$('shiftEmployer').value)?.breakMinutes??0;};
$('shiftForm').onsubmit=e=>{e.preventDefault();const s={id:uid(),employerId:$('shiftEmployer').value,date:$('shiftDate').value,start:$('shiftStart').value,end:$('shiftEnd').value,breakMinutes:Number($('shiftBreak').value),notes:$('shiftNotes').value};const c=calcShift(s);if(c?.error){alert(c.error);return;}if(!c){alert('Revisa el horario y el descanso.');return;}data.shifts.push(s);save();e.target.reset();$('shiftFormCard').classList.add('hidden');};
$('addEmployer').onclick=()=>openEmployer(null);
$('cancelEmployer').onclick=()=>$('employerFormCard').classList.add('hidden');
function openEmployer(id){
 editingEmployerId=id;const e=id?data.employers.find(x=>x.id===id):{name:'',currency:'DKK',breakMinutes:36,deduction:8,tax:35,rates:[]};
 $('empName').value=e.name;$('empCurrency').value=e.currency;$('empBreak').value=e.breakMinutes;$('empDeduction').value=e.deduction;$('empTax').value=e.tax;
 const rates=e.rates.length?e.rates:[{day:1,start:'00:00',end:'24:00',rate:0}];
 $('rateEditor').innerHTML=rates.map((r,i)=>rateRow(r,i)).join('')+`<button type="button" class="secondary" id="addRate" style="margin-top:10px">+ Agregar franja</button>`;
 $('addRate').onclick=()=>{const current=readRates();current.push({day:1,start:'00:00',end:'18:00',rate:0});$('rateEditor').innerHTML=current.map(rateRow).join('')+`<button type="button" class="secondary" id="addRate" style="margin-top:10px">+ Agregar franja</button>`;$('addRate').onclick=()=>{const rr=readRates();rr.push({day:1,start:'18:00',end:'24:00',rate:0});$('rateEditor').innerHTML=rr.map(rateRow).join('')+`<button type="button" class="secondary" id="addRate" style="margin-top:10px">+ Agregar franja</button>`;};};
 $('employerFormCard').classList.remove('hidden');showTab('employers');
}
function rateRow(r,i){return `<div class="card" style="padding:10px;margin:8px 0"><label>Día</label><select data-rday="${i}">${DAYS.map((d,n)=>`<option value="${n}" ${n===Number(r.day)?'selected':''}>${d}</option>`).join('')}</select><div class="grid"><div><label>Desde</label><input data-rstart="${i}" type="time" value="${r.start==='24:00'?'23:59':r.start}"></div><div><label>Hasta</label><input data-rend="${i}" type="time" value="${r.end==='24:00'?'23:59':r.end}"></div></div><label>Tarifa por hora</label><input data-rrate="${i}" type="number" min="0" step="0.01" value="${r.rate}"></div>`}
function readRates(){return [...document.querySelectorAll('[data-rday]')].map((x,i)=>({day:Number(x.value),start:document.querySelector(`[data-rstart="${i}"]`).value,end:document.querySelector(`[data-rend="${i}"]`).value,rate:Number(document.querySelector(`[data-rrate="${i}"]`).value)}));}
$('employerForm').onsubmit=e=>{e.preventDefault();let rates=readRates().map(r=>({...r,end:r.end==='23:59'?'24:00':r.end}));if(!rates.length||rates.some(r=>r.rate<0||r.start>=r.end)){alert('Revisa las tarifas: cada franja debe tener una tarifa y un horario válido.');return;}const obj={id:editingEmployerId||uid(),name:$('empName').value.trim(),currency:$('empCurrency').value,breakMinutes:Number($('empBreak').value),deduction:Number($('empDeduction').value),tax:Number($('empTax').value),rates};if(!obj.name){alert('Indica el nombre del empleador.');return;}if(editingEmployerId)data.employers=data.employers.map(x=>x.id===editingEmployerId?obj:x);else data.employers.push(obj);save();$('employerFormCard').classList.add('hidden');};
$('addPayment').onclick=()=>{$('paymentFormCard').classList.remove('hidden');showTab('payments');};
$('cancelPayment').onclick=()=>$('paymentFormCard').classList.add('hidden');
$('paymentForm').onsubmit=e=>{e.preventDefault();data.payments.push({id:uid(),employerId:$('paymentEmployer').value,periodStart:$('periodStart').value,periodEnd:$('periodEnd').value,paidDate:$('paidDate').value||null,gross:Number($('paidGross').value),net:Number($('paidNet').value)});save();e.target.reset();$('paymentFormCard').classList.add('hidden');};
$('exportData').onclick=()=>{const blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='shiftpay-backup-'+new Date().toISOString().slice(0,10)+'.json';a.click();URL.revokeObjectURL(url);};
$('importFile').onchange=async e=>{const f=e.target.files[0];if(!f)return;try{const d=JSON.parse(await f.text());if(!Array.isArray(d.employers)||!Array.isArray(d.shifts)||!Array.isArray(d.payments))throw Error();if(!confirm('Esto reemplazará los datos actuales. ¿Continuar?'))return;data=d;save();alert('Respaldo importado.');}catch{alert('El archivo no parece ser un respaldo ShiftPay válido.');}};
if('serviceWorker' in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(console.error));
load();
