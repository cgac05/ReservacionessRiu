# Inicio rápido

## Requisitos

- Node.js 20 o posterior.
- MongoDB accesible por una URI.

## Preparación

1. Por defecto, la app conecta a `mongodb://127.0.0.1:27017` y crea/usa `reservaciones_riu`; no requiere `.env` para desarrollo local. Si necesitas otros valores, copia `.env.example` a `.env` y ajústalos.
2. Ejecuta `npm install`.
3. Crea las cinco colecciones (`clientes`, `tipos_habitacion`, `habitaciones`, `reservaciones`, `pagos`), validadores e índices con `npm run db:init`. Si hay reservaciones del esquema anterior, el comando migra sus pagos, retira los folios y elimina `counters`.
4. (Opcional) Carga datos de demostración con `npm run db:seed`.
5. Inicia la aplicación con `npm start`, abre `http://localhost:3000/login` e inicia con usuario `admin` y contraseña `riu2026`.

## Recorrido manual

1. En **Habitaciones**, registra los tipos y habitaciones del inventario real.
2. Si ya hay clientes, busca uno por teléfono y país en la ficha de **Nueva reservación**; se muestran sus datos y sus cinco reservas más recientes. Si no existe, regístralo desde esa ficha y quedará seleccionado. El teléfono se guarda como dígitos planos. Para el registro legado sin lada, la búsqueda de México (`52`) también acepta lada ausente; no requiere normalización si el número ya está plano.
3. En **Nueva reservación**, consulta disponibilidad con dos fechas; la entrada no puede ser anterior a hoy. Prueba fechas contiguas a una reserva existente y rangos que se traslapen.
4. Selecciona uno o más cuartos y registra la reservación; el ticket usa el identificador MongoDB y muestra base, IVA incluido por habitación y total. Opcionalmente inicia el pago desde esta pantalla; el abono queda como documento en `pagos`.
5. En **Reservaciones**, combina filtros por rango, tipo, identificador y saldo.
6. Edita una reserva pagada; el total nuevo no puede quedar debajo de lo ya pagado. Cambia una reserva pendiente a confirmada solo después de registrar un abono.
7. Prueba cancelar con más de siete días, exactamente siete días, entre 24 horas y siete días, exactamente 24 horas y menos de 24 horas antes de la entrada.
8. Comprueba que una fecha inválida se rechaza. Ejecuta `npm run db:verify` para confirmar que MongoDB rechaza un cliente que incumple `$jsonSchema`.

El registro de pago crea un documento en `pagos` y actualiza condicionalmente `pagado` y `saldo` en la reservación; si no se aplica el abono, el servicio compensa eliminando el documento de pago. El login usa credenciales fijas para la demostración escolar y sesiones en memoria; reiniciar el proceso cierra las sesiones. El control de concurrencia de habitaciones coordina altas y cambios de fechas dentro de un proceso Node. Ejecuta una sola instancia.
