# Plan de Implementación — Reservaciones Riu

**Destino:** `specs/001-reservaciones-riu/plan.md`
**Rama:** `001-reservaciones-riu`
**Fecha:** 2026-11-14
**Constitución aplicable:** v1.0.0

---

## 1. Resumen

Sistema de gestión de reservaciones hoteleras construido sobre Node.js y MongoDB, con interfaz administrativa renderizada en servidor.

El proyecto se desarrolla **desde cero**. Existe un sistema previo en PHP con SQL Server y plantilla AdminLTE, del cual se conservan únicamente dos cosas: el **análisis del dominio** (entidades, flujos, filtros, pantallas) y los **assets de la plantilla**. Ninguna línea de su backend se reutiliza, porque el cambio de lenguaje la invalida por completo.

El alcance funcional se reduce respecto al modelo original: de las nueve tablas del esquema relacional se conservan cinco entidades.

---

## 2. Contexto técnico

| Aspecto | Decisión |
|---|---|
| Lenguaje / runtime | Node.js (LTS vigente), JavaScript |
| Framework HTTP | Express |
| Base de datos | MongoDB |
| Acceso a datos | Driver oficial `mongodb` |
| Motor de vistas | EJS (render en servidor) |
| Plantilla UI | AdminLTE 2.4.4, instalada vía npm |
| Tipo de proyecto | Aplicación web monolítica, server-rendered |
| Despliegue objetivo | Local / servidor único |
| Escala esperada | Decenas de habitaciones, miles de reservaciones |
| Pruebas | Manuales guiadas, más pruebas unitarias sobre `services/` |

---

## 3. Decisiones técnicas y su justificación

### 3.1 Desde cero en Node, no migración del PHP

El backend anterior (modelo, controlador, enrutamiento, procedimientos almacenados) es PHP y T-SQL: nada de eso cruza a Node. Dado que el backend se reescribe íntegro de todas formas, la única pieza reutilizable del proyecto entero es la capa de presentación.

### 3.2 Render en servidor con EJS

La conversión del markup PHP a EJS es mecánica y preserva el trabajo de maquetación ya hecho:

```
<?php echo $value["Clave de reserva"] ?>      →  <%= r.clave_reserva %>
<?php foreach($reservaciones as $value){ ?>   →  <% reservaciones.forEach(r => { %>
<?php include "modulos/header.php"; ?>        →  <%- include('partials/header') %>
```

Una SPA (React/Vue) implicaría descartar ese markup, porque AdminLTE 2 depende de Bootstrap 3 y de plugins jQuery que operan sobre el DOM directamente.

### 3.3 Conservar AdminLTE 2.4.4

La versión instalada es AdminLTE 2.4.4 sobre Bootstrap 3.3.7 y jQuery 3.3.1. Actualizar a AdminLTE 4 implicaría atravesar dos generaciones de cambios rompientes (Bootstrap 3 → 4 → 5): `data-toggle` pasa a `data-bs-toggle`, desaparecen plugins como ControlSidebar y Toasts en favor de componentes nativos de Bootstrap 5, y clases como `elevation-4` o `skin-blue sidebar-mini` dejan de existir. En la práctica, cambiar de plantilla equivale a reescribir las vistas.

Se conserva la versión actual y la deuda se contiene mediante el Artículo XI de la constitución. La decisión es reversible al costo de un archivo de layout.

### 3.4 Driver oficial en lugar de ODM

Se usa el driver `mongodb` directamente, sin Mongoose. La materia evalúa el modelado y el uso de MongoDB; un ODM interpone una capa que oculta pipelines, operadores de actualización y validadores de colección —justo lo que se busca demostrar. La validación se implementa explícitamente en dos frentes, conforme al Artículo V.

**Contrapartida aceptada:** más código repetitivo en `repositories/`. Se mitiga con funciones auxiliares compartidas.

### 3.5 Lógica de negocio en la aplicación

Los tres procedimientos almacenados, el trigger y la vista actualizable del sistema anterior no tienen equivalente en MongoDB. Su lógica se traslada a `services/`. Ver §6.

---

## 4. Alcance del modelo de datos

### 4.1 Entidades dentro de alcance

1. **Cliente**
2. **TipoHabitacion**
3. **Habitacion**
4. **Reservacion**
5. **Pago**

### 4.2 Entidades retiradas del modelo original y sus consecuencias

| Entidad original | Estado | Consecuencia |
|---|---|---|
| `Empleados` | **Fuera de alcance** | Desaparece el actor que registra la reserva. Se elimina `EmpleadoID` de la reservación y la columna *Nombre empleado* del listado. El procedimiento `sp_CrearCabeceraReserva` pierde ese parámetro. |
| `Servicios` | **Fuera de alcance** | El total de una reservación se calcula exclusivamente a partir del hospedaje. Desaparece el concepto de cargo adicional. |
| `Reservacion_Servicios` | **Fuera de alcance** | Tabla puente de una relación que ya no existe. |
| `Reservacion_Habitaciones` | **Absorbida** | La relación N:M persiste, pero deja de ser una entidad: se modela como arreglo embebido dentro de la reservación. |

### 4.3 Cambio de alcance respecto al sistema anterior

`Pago` existía en el esquema relacional pero **ningún código del sistema anterior lo utilizaba**. En este proyecto es funcionalidad nueva, no migrada: se diseña e implementa desde cero.

### 4.4 Aclaraciones resueltas

- **Autenticación:** login de demostración escolar, sin usuarios persistidos. Credenciales fijas `admin` / `riu2026`; sesiones HTTP con vencimiento de ocho horas.
- **Edición con pagos:** permitida. El total se recalcula con el precio snapshot de cada habitación. Se rechaza la edición si el total resultante es menor que los abonos registrados.
- **Cancelación con pagos:** conserva el historial de abonos y registra penalización/reembolso dentro de la reservación: 25% cuando restan siete días o más, 50% si restan menos de siete días y al menos 24 horas, y 100% si restan menos de 24 horas.

---

## 5. Estructura del proyecto

```
reservaciones-riu/
├── .env.example
├── .gitignore
├── package.json
├── src/
│   ├── app.js                    # ensamblado de Express
│   ├── server.js                 # arranque, cierre ordenado
│   ├── config/
│   │   ├── env.js                # lectura y validación de variables
│   │   └── db.js                 # MongoClient único (Art. IX)
│   ├── routes/
│   │   ├── index.routes.js
│   │   ├── reservaciones.routes.js
│   │   ├── habitaciones.routes.js
│   │   ├── clientes.routes.js
│   │   └── pagos.routes.js
│   ├── controllers/              # HTTP: leer petición, responder
│   ├── services/                 # reglas de negocio (Art. II)
│   │   ├── reservaciones.service.js
│   │   ├── disponibilidad.service.js
│   │   ├── tarificacion.service.js
│   │   └── pagos.service.js
│   ├── repositories/             # consultas y pipelines
│   ├── models/
│   │   ├── schemas/              # $jsonSchema por colección
│   │   └── indexes.js            # declaración de índices
│   ├── middleware/
│   │   ├── validate.js           # validación de entrada (Art. V)
│   │   └── error-handler.js      # manejador central (Art. VI)
│   └── lib/
│       ├── errors.js
│       ├── logger.js
│       └── fechas.js             # normalización UTC (Art. VII)
├── views/
│   ├── layouts/main.ejs          # TODO el markup de plantilla (Art. XI)
│   ├── partials/
│   └── pages/
│       ├── reservaciones.ejs
│       ├── nueva-reserva.ejs
│       └── habitaciones.ejs
├── public/                       # assets propios
└── scripts/
    ├── init-db.js                # crea colecciones con validator + índices
    └── seed.js                   # datos de prueba
```

Los assets de AdminLTE se sirven desde `node_modules`, no se copian al repositorio:

```js
app.use('/assets', express.static('node_modules/admin-lte'));
```

---

## 6. Reemplazo de los objetos de SQL Server

| Objeto original | Tipo | Destino |
|---|---|---|
| `vw_reservacion` | Vista (usada para leer **y escribir**) | Lectura: pipeline de agregación en `reservaciones.repository.js`. Escritura: operaciones directas sobre la colección. Una vista de MongoDB es de solo lectura y no admite `UPDATE` ni `DELETE`. |
| `sp_ObtenerHabitacionesDisponibles` | Procedimiento | `disponibilidad.service.js` |
| `sp_CrearCabeceraReserva` | Procedimiento | `reservaciones.service.js` — ya sin `@EmpleadoID` |
| `sp_obtnerCliente` (parámetros `OUTPUT`) | Procedimiento | Consulta directa a `clientes` desde el repositorio |
| Trigger sobre `Reservacion_Habitaciones` | Trigger | `tarificacion.service.js`, ejecutado **antes** de la escritura |
| `beginTransaction / commit / rollBack` | Transacción | Eliminado: el alta es un `insertOne()` único (Art. IV) |

---

## 7. Verificación contra la constitución

| Artículo | Cómo lo satisface este plan |
|---|---|
| I — Modelo como entregable | `data-model.md` documenta y justifica cada decisión |
| II — Lógica en `services/` | §6 asigna destino explícito a cada SP y al trigger |
| III — Capas estrictas | §5 declara la estructura de carpetas |
| IV — Atomicidad por diseño | Habitaciones embebidas; Pago como colección de dominio con control de saldo y compensación de escritura fallida |
| V — Doble validación | `middleware/validate.js` + `models/schemas/` |
| VI — Errores propagados | `middleware/error-handler.js` central |
| VII — Fechas UTC | `lib/fechas.js` y `bsonType: "date"` |
| VIII — Entrada hostil | Lista blanca de filtros en los repositorios |
| IX — Conexión única | `config/db.js` |
| X — Repositorio limpio | Assets desde `node_modules`, `.env.example` |
| XI — Presentación aislada | `views/layouts/main.ejs` concentra la plantilla |
| XII — Ambigüedad marcada | §4.4 registra las reglas confirmadas por el usuario |

**Violaciones:** ninguna.

---

## 8. Riesgos

| Riesgo | Impacto | Mitigación |
|---|---|---|
| Doble reservación por error en comparación de fechas | Alto — corrompe la operación sin lanzar error | Art. VII; índice sobre el rango; prueba explícita de traslape en los cuatro casos frontera |
| Condición de carrera: dos altas simultáneas sobre la misma habitación | Alto | Revalidar y serializar altas/ediciones dentro del único proceso Node previsto; ejecutar una sola instancia |
| Precios históricos alterados al cambiar tarifa | Medio — contabilidad incorrecta | Snapshot de `precio_noche` en la reservación (Art. IV) |
| Desfase entre colección `pagos` y resumen `pagado`/`saldo` | Medio | Actualización condicional atómica de la reservación y compensación al rechazar o fallar el registro; una sola instancia local |
| AdminLTE 2 sin soporte | Bajo en lo académico | Deuda registrada y contenida (Art. XI) |
| Ausencia de esquema produce documentos heterogéneos | Alto a mediano plazo | `$jsonSchema` estricto desde la creación de la colección |

---

## 9. Fases de implementación

Resumen de alto nivel; el desglose en tareas corresponde a `tasks.md`.

| Fase | Contenido | Resultado verificable |
|---|---|---|
| 0 — Cimientos | Proyecto Node, `.gitignore`, variables de entorno, conexión única, layout EJS, assets servidos | La aplicación levanta y muestra el layout vacío |
| 1 — Base de datos | `init-db.js`: colecciones con `$jsonSchema`, índices, `seed.js` | Un documento inválido es rechazado por la base |
| 2 — Catálogos | Tipos de habitación y habitaciones: lectura y alta | Listado de habitaciones con su tipo |
| 3 — Clientes | Alta y búsqueda por correo | Alta de cliente desde la interfaz |
| 4 — Disponibilidad | `disponibilidad.service.js` y su endpoint | Habitaciones libres en un rango, correcto en los casos frontera |
| 5 — Alta de reservación | Cálculo de total, escritura atómica, pantalla de nueva reserva | Reserva registrada en una sola escritura |
| 6 — Consulta | Pipeline que reemplaza `vw_reservacion`, filtros, listado | Listado filtrable operativo |
| 7 — Edición y cancelación | Cambio de fechas y estado; penalizaciones y reembolsos | Transiciones válidas, reembolsos registrados y conflictos rechazados |
| 8 — Pagos | Registro de pago, recálculo de saldo | Saldo consistente tras varios abonos |
| 9 — Cierre | Manejo de errores, escape de salida, `quickstart.md`, documentación del modelo | Puertas de calidad de la constitución satisfechas |

---

## 10. Complejidad y deuda

| Elemento | Justificación |
|---|---|
| Driver nativo en lugar de ODM | Decisión deliberada: hace visible el uso de MongoDB, que es lo evaluado (§3.4) |
| Plantilla sin mantenimiento | Costo de migración desproporcionado frente al valor evaluable (§3.3) |
| Sin pruebas end-to-end | Fuera de alcance; se compensa con pruebas unitarias sobre `services/` y pruebas manuales documentadas |
| Desnormalización por snapshot | No es redundancia accidental: preserva la exactitud del registro histórico (Art. IV) |
