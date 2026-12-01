# ShiftPay PWA — MVP inicial

Esta versión está pensada para usarse desde iPhone sin Mac. Es una aplicación web instalable (PWA), no una app nativa Swift.

## Funciones incluidas
- Dashboard con horas pagadas, bruto y neto estimado acumulado.
- Registro y eliminación de turnos.
- Varios empleadores con monedas, descansos, deducciones e impuestos independientes.
- Reglas de tarifas por día de semana y franja horaria.
- Registro de pagos reales por período.
- Exportación e importación de respaldo JSON.
- Caché offline mediante Service Worker.

## Configuración inicial
Se crea un empleador Netto / Vi-kar con:
- Lunes a viernes: 173 DKK/h hasta las 18:00 y 207 DKK/h desde las 18:00.
- Sábado: 203 DKK/h.
- Domingo: 239 DKK/h.
- Descanso: 36 minutos.
- Modelo de deducciones provisional: 8% y luego 35%.

## Cómo instalar desde iPhone
La PWA debe publicarse primero en un hosting HTTPS. Después:
1. Abre la URL publicada en Safari.
2. Pulsa Compartir.
3. Selecciona “Agregar a pantalla de inicio”.
4. Activa “Abrir como app” si aparece esa opción.
5. Pulsa Agregar.

Tras la primera carga correcta, los archivos de la aplicación quedan disponibles offline. Los datos se guardan localmente en el almacenamiento del navegador. No borres los datos de Safari sin exportar antes un respaldo.

## Importante: límites de esta versión
- El descanso se descuenta proporcionalmente del bruto del turno porque todavía no se registra su hora exacta.
- El cálculo fiscal es una estimación, no una nómina danesa oficial.
- No hay sincronización entre dispositivos.
- En la pantalla de tarifas, para una franja que termina a medianoche se usa 23:59 como selector visual y se interpreta como 24:00.
- La aplicación es un MVP para validar el flujo; conviene probar los casos de turnos nocturnos, tarifas sin configurar y restauración de respaldo antes de confiarle registros importantes.

## Privacidad
No incorpora analítica, publicidad, cuentas ni llamadas a APIs externas. La publicación HTTPS sirve los archivos de la app; el uso diario y los cálculos no requieren conexión después de instalar/cargarla.
