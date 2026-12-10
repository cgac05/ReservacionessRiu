# Inicio rápido

## Preparación

1. Verifica `node -v`. Se requiere Node.js 20.19 o posterior. Desde la raíz del proyecto ejecuta `npm install`.
2. Crea un clúster de MongoDB Atlas. En **Database Access**, crea un usuario de base de datos con los roles `readWrite` y `dbAdmin` sobre la base que usarás. En **Network Access**, agrega la IP pública del equipo donde corre Express.
3. Copia `.env.example` a `.env`. En Atlas, abre **Connect → Drivers** y guarda la URI completa en `MONGODB_URI`. Completa las credenciales del usuario de base de datos y codifica los caracteres reservados de la contraseña. `MONGODB_DB` usa `reservaciones_riu` por defecto.
4. Ejecuta `npm run db:init`. Crea las colecciones y sincroniza los índices. En una base de la versión anterior, retira los validadores de colección y migra los pagos embebidos.
5. Ejecuta `npm run db:seed` dos veces. Ambas ejecuciones deben terminar correctamente. La muestra incluye tres tipos con prefijo **Demo Riu**, seis habitaciones **DRIU-101** a **DRIU-106**, cuatro clientes de `example.test`, cuatro reservaciones y tres pagos. La segunda ejecución conserva los registros existentes y sus fechas.
6. Ejecuta `npm run db:verify` y `npm test`. El primer comando muestra el error de validación esperado de un cliente de prueba. Las pruebas automatizadas usan Supertest y dobles de servicios.
7. Ejecuta `npm start`. Espera los mensajes `MongoDB conectado` y `servidor listo`. Abre [el login local](http://localhost:3000/login) e inicia sesión con `admin` y `riu2026`.

`npm run dev` reinicia Express al cambiar el código. `npm run db:phones:normalize` es una migración para datos de la versión anterior que actualiza teléfonos en la base configurada. El recorrido habitual funciona con los números de demostración tal como se cargan.

## Recorrido manual

Abre **Red** en las herramientas del navegador y filtra por **Fetch/XHR**. Las pantallas cargan y guardan datos con la API JSON bajo `/api`. Los avisos muestran el resultado de la operación y la tabla o el resumen se actualizan sin recargar la página.

1. **Login y navegación.** Inicia sesión y abre las cuatro secciones del menú. Al final del recorrido, abre el menú de usuario, pulsa **Salir** y comprueba que el login reaparece. Una petición a la API sin sesión devuelve `401`.
2. **Habitaciones.** Crea un tipo de prueba con un nombre único y una habitación asociada. Edita el tipo y comprueba que su nuevo nombre aparece en la habitación. Edita el piso de la habitación. Intenta borrar el tipo con la habitación todavía asociada y comprueba el aviso `409 IN_USE`. Crea una habitación y un tipo adicionales sin referencias para verificar que se pueden eliminar en ese orden.
3. **Clientes.** Crea un cliente temporal con correo único, búscalo por nombre, apellido o correo y edítalo desde su modal. Antes de eliminarlo, intenta crear otro con el mismo correo. Debe aparecer el aviso de duplicado y el campo resaltado. Elimina el cliente temporal sin reservaciones.
4. **Nueva reservación.** Busca a Ana Ríos con país Estados Unidos/Canadá (`+1`) y teléfono `202 555 0100`. La ficha muestra su historial. Para probar el alta desde esa ficha, busca con un número libre y registra otro huésped. Elige fechas futuras, filtra por el tipo de prueba y consulta disponibilidad. Selecciona la habitación de prueba y guarda. El aviso de éxito precede a la apertura del **Ticket**, donde aparecen la tarifa, el IVA incluido y el total.
5. **Reservaciones.** Busca la reserva por ID y combina los filtros de fechas, tipo, estado y saldo. En una reserva activa, verifica que la misma habitación deja de aparecer para un rango traslapado. Una entrada en la fecha de salida anterior permite estancias contiguas.
6. **Pago y edición.** Abre **Pago**, registra un abono menor al saldo y comprueba que el historial y el saldo se actualizan. En **Editar**, cambia la salida y confirma la reservación si ya tiene un abono. El total se recalcula con la tarifa guardada para esa estancia. Un total por debajo de lo pagado devuelve un conflicto.
7. **Cancelación.** Desde el listado, pulsa **Cancelar**, revisa la penalización y el reembolso, y confirma. La fila muestra `Cancelada` y la habitación se libera. El ticket conserva el historial. La penalización es del 25 % con siete días o más, del 50 % con menos de siete días y al menos 24 horas, y del 100 % con menos de 24 horas.
8. **Referencias y 404.** Intenta eliminar un cliente con reservaciones y comprueba el bloqueo, incluso si la reservación está cancelada. Una habitación se puede eliminar después de cancelar su última reservación activa. Con la sesión abierta, una URL de página desconocida muestra el 404 HTML y una URL desconocida bajo `/api` devuelve un 404 JSON.

[Variables de entorno, modelos, endpoints y ejemplos con curl](README.md).
