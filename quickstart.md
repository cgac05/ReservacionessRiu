# Inicio rápido

## Requisitos

- Node.js 20.19 o posterior.
- Un clúster de MongoDB Atlas.

## Preparación

1. Prepara MongoDB Atlas.
   - Crea un clúster en tu proyecto de Atlas.
   - En **Database Access**, crea un usuario de base de datos con los roles `readWrite` y `dbAdmin` sobre `reservaciones_riu`.
   - En **Network Access**, agrega la IP pública desde la que se conectará la aplicación. [Guía de acceso por IP de Atlas](https://www.mongodb.com/docs/atlas/security/add-ip-address-to-list/).
   - En el clúster, abre **Connect → Drivers** y copia la cadena de conexión. Copia `.env.example` a `.env`, asigna la cadena completa a `MONGODB_URI` y conserva `MONGODB_DB=reservaciones_riu`. Codifica los caracteres especiales de la contraseña si los contiene.
2. Ejecuta `npm install`.
3. Ejecuta `npm run db:init` para crear las colecciones, retirar los validadores antiguos y sincronizar los índices. Si hay reservaciones del esquema anterior, el comando migra sus pagos y retira los folios.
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
8. Comprueba que una fecha inválida se rechaza. Ejecuta `npm run db:verify` para ver el `ValidationError` de Mongoose al validar un cliente sin apellido y con correo inválido.

El registro de pago crea un documento en `pagos` y actualiza condicionalmente `pagado` y `saldo` en la reservación; si no se aplica el abono, el servicio compensa eliminando el documento de pago. El login usa credenciales fijas para la demostración escolar y sesiones en memoria; reiniciar el proceso cierra las sesiones. El control de concurrencia de habitaciones coordina altas y cambios de fechas dentro de un proceso Node. Ejecuta una sola instancia.
