# Reservaciones Riu

Aplicación administrativa para gestionar huéspedes, tipos de habitación, inventario, disponibilidad, reservaciones y abonos. La interfaz usa EJS, AdminLTE 2.4.4, Bootstrap 3 y SweetAlert. Node.js y Express exponen una API REST en JSON, y Mongoose 9 valida y guarda los datos en MongoDB Atlas.

## Instalación

Requisitos: Node.js **20.19 o posterior**, npm, acceso a un clúster de MongoDB Atlas y un navegador. Los comandos se ejecutan desde la raíz del repositorio.

1. Instala las dependencias con `npm install`.
2. Copia `.env.example` a `.env`. Usa `Copy-Item .env.example .env` en PowerShell o `cp .env.example .env` en un shell POSIX.
3. En Atlas, crea un clúster y un usuario de base de datos con `readWrite` y `dbAdmin` sobre `reservaciones_riu`, o sobre la base configurada en `MONGODB_DB`. Agrega la IP pública del equipo en **Network Access**. En **Connect → Drivers**, copia la URI a `MONGODB_URI`, sustituye los marcadores con los datos del usuario de base de datos y codifica los caracteres reservados de la contraseña.
4. Ejecuta `npm run db:init` para preparar las colecciones y los índices. Al migrar una base anterior, también retira los validadores de colección y mueve los pagos embebidos a su propia colección.
5. Ejecuta `npm run db:seed` para agregar la muestra de 3 tipos, 6 habitaciones, 4 clientes, 4 reservaciones y 3 pagos. Puedes repetir el comando. Las fechas de la muestra se calculan al crear cada reservación por primera vez.
6. Ejecuta `npm start` y abre [el login local](http://localhost:3000/login). Usa el puerto configurado si cambiaste `PORT`.

### Variables de entorno

| Variable | Uso | Predeterminado |
| --- | --- | --- |
| `MONGODB_URI` | Cadena de conexión de Atlas. Es obligatoria. | — |
| `MONGODB_DB` | Base de datos dentro del clúster. | `reservaciones_riu` |
| `PORT` | Puerto HTTP entre 1 y 65535. | `3000` |
| `NODE_ENV` | Entorno de ejecución. En producción se activa la cookie segura y se requiere HTTPS para la sesión. | `development` |
| `SESSION_SECRET` | Secreto para firmar la cookie. En producción debe tener al menos 32 bytes. | Valor interno para desarrollo |

Guarda la configuración local en `.env`, que está excluido de Git. Los valores de acceso a Atlas se configuran por equipo.

### Sesión de demostración y pruebas

- Usuario de demostración `admin`, contraseña `riu2026`. Las sesiones duran hasta ocho horas y se guardan en la colección `sesiones` de Atlas. **Salir** elimina la sesión.
- `npm test` ejecuta pruebas de servicios, esquemas, vistas y la API con Supertest. No necesita Atlas.
- `npm run db:verify` comprueba que Mongoose rechaza un cliente inválido sin conectarse a Atlas.
- [Inicio rápido y recorrido manual](quickstart.md).

## Despliegue en Vercel

1. Tras revisar y confirmar los cambios, publica la rama con `git push -u origin alda`. Importa el repositorio en Vercel y usa la raíz como directorio del proyecto. Configura `alda` como rama de Preview, o como rama de producción si ese es el destino previsto.
2. Agrega `MONGODB_URI`, `MONGODB_DB` y un `SESSION_SECRET` de al menos 32 bytes en **Settings → Environment Variables** para el entorno que vas a desplegar. Puedes generar el secreto con `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"`. El runtime usa el entorno de producción y sirve HTTPS. Vercel administra el puerto.
3. En **Atlas → Network Access**, agrega `0.0.0.0/0` si el despliegue usa IP de salida dinámica. Ese rango admite conexiones desde cualquier IP. Usa un usuario de Atlas dedicado con permisos sobre la base de demostración y protege el Preview, ya que el login de la aplicación usa credenciales públicas de demostración. Ejecuta `npm run db:init` desde un equipo autorizado antes del primer despliegue. `npm run db:seed` es opcional para cargar la muestra.
4. El preset **Express** ejecuta `npm run vercel-build` por la configuración del repositorio. Deja el directorio de salida en el valor predeterminado. El script copia y verifica los recursos bajo `public/` en sus rutas finales. El builder elige `index.js` por delante de `src/app.js` e incluye `views/**/*` en la función. [Express en Vercel](https://vercel.com/docs/frameworks/backend/express) · [Código del builder](https://github.com/vercel/vercel/blob/main/packages/express/src/build.ts).
5. Abre el URL HTTPS de **Preview** y comprueba que `/login` y, después de iniciar sesión, `/reservaciones`, `/habitaciones`, `/clientes` y `/reservaciones/nueva` devuelven `200`. En **Red** verifica los CSS, los scripts y las fotos bajo `/assets/`, `/public/`, `/recursos/` e `/imagenes/`. Comprueba que la cookie `riu.sid` tiene el atributo `Secure`, que Atlas tiene el registro de sesión en `sesiones` y que **Salir** revoca el acceso a la API.

El bloqueo de disponibilidad funciona dentro de cada instancia de Node. Con varias instancias de Vercel, las solicitudes concurrentes pueden superar ese bloqueo al intentar reservar la misma habitación.

## Estructura del proyecto

| Ruta | Responsabilidad |
| --- | --- |
| `src/routes/` | Define las rutas de páginas y API, aplica autenticación y valida los parámetros o los campos del cuerpo. |
| `src/controllers/` | Adapta peticiones a llamadas de servicio y devuelve EJS, JSON o las redirecciones de autenticación. |
| `src/services/` | Aplica las reglas de negocio de disponibilidad, altas, cambios de estado, pagos y cancelaciones. |
| `src/repositories/` | Ejecuta consultas, agregaciones y escrituras con Mongoose. |
| `src/models/` | Define colecciones, tipos, validadores, referencias e índices. |
| `src/config/` y `src/middleware/` | Configuran Atlas, el entorno, la sesión, las validaciones y las respuestas de error. |
| `views/` y `public/` | Contienen las plantillas EJS, el CSS y los scripts de pantalla. Las operaciones usan `fetch` y JSON. |
| `scripts/` y `tests/` | Preparación de la base, datos de demostración y pruebas automatizadas. |
| `docs/capturas/` | Capturas de la interfaz antes y después de R4. |

## Modelos de Mongoose

| Modelo y colección | Campos principales y validaciones | Relaciones |
| --- | --- | --- |
| `Cliente` · `clientes` | Nombre y apellido requeridos, email único con formato validado, lada admitida, teléfono opcional de 7 a 10 dígitos y fecha de registro. | La reservación guarda su referencia y una copia de sus datos. |
| `TipoHabitacion` · `tipos_habitacion` | Nombre único, descripción opcional, capacidad entera de 1 a 20, tarifa positiva en Decimal128 e indicador de actividad. | Referenciado por las habitaciones. |
| `Habitacion` · `habitaciones` | Número único, piso entero no negativo, estado `Disponible`, `Mantenimiento` o `Baja`, y tipo requerido. | `tipo.tipo_id` → `TipoHabitacion`. |
| `Reservacion` · `reservaciones` | Fechas requeridas con salida posterior a la entrada, 1 a 365 noches, 1 a 10 habitaciones, estado permitido, tarifas históricas, importes y datos de cancelación. | `cliente.cliente_id` → `Cliente`, `habitaciones[].habitacion_id` → `Habitacion` y virtual `pagos`. |
| `Pago` · `pagos` | Reservación y fecha requeridas, monto positivo en Decimal128, medio `Efectivo`, `Tarjeta` o `Transferencia`, y referencia opcional. | `reservacion_id` → `Reservacion`. |

```mermaid
erDiagram
  CLIENTE ||--o{ RESERVACION : "cliente.cliente_id (ref Cliente)"
  TIPO_HABITACION ||--o{ HABITACION : "tipo.tipo_id (ref TipoHabitacion)"
  HABITACION ||--o{ RESERVACION : "habitaciones[].habitacion_id (ref Habitacion)"
  RESERVACION ||--o{ PAGO : "reservacion_id (ref Reservacion)"
```

Los listados de habitaciones usan `populate('tipo.tipo_id')`. El detalle de la reservación popula el cliente, las habitaciones y el virtual `pagos`, ordenado por fecha. Las copias de nombres y tarifas conservan el contexto histórico de la reservación. [Esquemas e índices](specs/001-reservaciones-riu/data-model.md).

## API REST

Envía cuerpos de escritura con `Content-Type: application/json`. El servidor representa ObjectId y Decimal128 como cadenas en JSON. Las altas devuelven `201`, el recurso creado y `Location`. Una sesión ausente devuelve `401`, una ruta inexistente devuelve `404` y un fallo interno devuelve `500` genérico. Los errores usan `{ "error": { "code": "...", "message": "...", "details": {} } }`. El campo `details` es opcional.

| Método | Ruta | Descripción y parámetros de consulta | Cuerpo JSON | Respuestas específicas |
| --- | --- | --- | --- | --- |
| GET | `/api/clientes` | Lista por nombre, apellido o correo con `q`. `sort=desc` invierte el orden por apellido y nombre. | — | 200 |
| GET | `/api/clientes/buscar` | Busca por `telefono` y `codigo_pais`, con historial. Si no encuentra cliente, devuelve `client: null`. | — | 200, 400 |
| GET | `/api/clientes/:id` | Detalle y últimas cinco reservaciones. | — | 200, 400, 404 |
| POST | `/api/clientes` | Registra un cliente. | `nombre, apellido, email, telefono?, codigo_pais?` | 201, 400, 409 |
| PUT | `/api/clientes/:id` | Edita los datos de contacto. | `nombre, apellido, email, telefono?, codigo_pais?` | 200, 400, 404, 409 |
| DELETE | `/api/clientes/:id` | Elimina el cliente si no tiene reservaciones. | — | 200, 400, 404, 409 |
| GET | `/api/tipos-habitacion` | Lista tipos activos. `todos=1` incluye los inactivos. | — | 200 |
| GET | `/api/tipos-habitacion/:id` | Detalle de un tipo. | — | 200, 400, 404 |
| POST | `/api/tipos-habitacion` | Registra un tipo activo. | `nombre, capacidad, precio_por_noche, descripcion?` | 201, 400, 409 |
| PUT | `/api/tipos-habitacion/:id` | Edita un tipo. El nuevo nombre se propaga a las habitaciones. | `nombre, capacidad, precio_por_noche, descripcion?, activo?` | 200, 400, 404, 409 |
| DELETE | `/api/tipos-habitacion/:id` | Elimina el tipo si ninguna habitación lo usa. | — | 200, 400, 404, 409 |
| GET | `/api/habitaciones` | Lista con el tipo poblado. Filtros `tipo` (ID), `estado` y `piso`. | — | 200, 400 |
| GET | `/api/habitaciones/:id` | Detalle de una habitación. | — | 200, 400, 404 |
| POST | `/api/habitaciones` | Registra una habitación disponible. | `numero, piso, tipo_id` | 201, 400, 409 |
| PUT | `/api/habitaciones/:id` | Edita la habitación. | `numero, piso, tipo_id, estado?` | 200, 400, 404, 409 |
| DELETE | `/api/habitaciones/:id` | Elimina la habitación si no tiene reservaciones pendientes o confirmadas. | — | 200, 400, 404, 409 |
| GET | `/api/disponibilidad` | Habitaciones libres para `desde`, `hasta` y `tipo_id` opcional. | — | 200, 400 |
| GET | `/api/reservaciones` | Lista paginada con `desde`, `hasta`, `tipo` (nombre), `id`, `estado` (repetible), `conSaldo=1` y `pagina`. | — | 200, 400 |
| GET | `/api/reservaciones/:id` | Detalle con cliente, habitaciones y pagos. | — | 200, 400, 404 |
| GET | `/api/reservaciones/:id/cliente` | Copia de los datos del huésped en la reservación. | — | 200, 400, 404 |
| POST | `/api/reservaciones` | Crea una reservación y admite un abono inicial. | `cliente_id, fecha_entrada, fecha_salida, habitaciones` (IDs), `iniciar_pago?, monto_inicial?, metodo_pago_inicial?, referencia_inicial?` | 201, 400, 404, 409 |
| PUT | `/api/reservaciones/:id` | Edita fechas y estado. | `fecha_entrada, fecha_salida, estado` | 200, 400, 404, 409 |
| DELETE | `/api/reservaciones/:id` | Cancela la reservación y devuelve penalización y reembolso. | — | 200, 400, 404, 409 |
| GET | `/api/reservaciones/:id/cancelacion` | Previsualiza la penalización y el reembolso. | — | 200, 400, 404, 409 |
| GET | `/api/reservaciones/:id/pagos` | Lista los pagos en orden cronológico. | — | 200, 400, 404 |
| GET | `/api/reservaciones/:id/pagos/:pagoId` | Detalle del pago dentro de la reservación. | — | 200, 400, 404 |
| POST | `/api/reservaciones/:id/pagos` | Registra un pago y actualiza el saldo. | `monto, metodo_pago, referencia?` | 201, 400, 404, 409 |

Los nombres terminados en `?` son opcionales. El abono inicial usa `iniciar_pago: "si"` y requiere `monto_inicial` y `metodo_pago_inicial`. Las fechas se envían como `AAAA-MM-DD`. Las bajas bloqueadas por referencias devuelven `409 IN_USE`.

### Ejemplos con curl

Ejemplos para un shell POSIX, con la app en desarrollo. El login guarda la cookie de sesión en un archivo temporal. En los dos últimos ejemplos, sustituye el ID por `client._id` devuelto por el POST para editar y borrar únicamente ese cliente de prueba.

```bash
base='http://localhost:3000'
cookie=$(mktemp)

curl -i -c "$cookie" -d 'usuario=admin&contrasena=riu2026' "$base/auth/login"

curl -b "$cookie" --get --data-urlencode 'q=Ríos' "$base/api/clientes"

curl -i -b "$cookie" -H 'Content-Type: application/json' \
  -d '{"nombre":"Ana","apellido":"Prueba","email":"api.riu@example.test"}' \
  "$base/api/clientes"

id='<id-devuelto-por-el-post>'
curl -i -b "$cookie" -X PUT -H 'Content-Type: application/json' \
  -d '{"nombre":"Ana","apellido":"Ríos","email":"api.riu@example.test"}' \
  "$base/api/clientes/$id"

curl -i -b "$cookie" -X DELETE "$base/api/clientes/$id"
rm -f "$cookie"
```

## Pantallas

| Pantalla | Captura |
| --- | --- |
| Inicio de sesión | [Login](docs/capturas/despues/login.png) |
| Reservaciones y filtros | [Reservaciones](docs/capturas/despues/reservaciones.png) |
| Alta de reservación | [Nueva reservación](docs/capturas/despues/nueva-reserva.png) |
| Tipos e inventario | [Habitaciones](docs/capturas/despues/habitaciones.png) |
| Contactos y búsqueda | [Clientes](docs/capturas/despues/clientes.png) |
| Abonos | [Pago](docs/capturas/despues/pago.png) |
| Edición de estancia | [Editar reservación](docs/capturas/despues/editar-reserva.png) |
| Penalización y reembolso | [Cancelar reservación](docs/capturas/despues/cancelar-reserva.png) |
| Desglose de la estancia | [Ticket](docs/capturas/despues/ticket.png) |
| Página inexistente | [Error 404](docs/capturas/despues/error.png) |

![Listado de reservaciones y filtros](docs/capturas/despues/reservaciones.png)

## Diseño original

`vistas/` y los archivos PHP contienen el diseño original del proyecto. Las plantillas EJS retoman su estructura de AdminLTE. Express sirve los recursos originales en solo lectura mediante `/recursos` y `/imagenes`. La aplicación evaluada es la de **Node.js y Express**.
