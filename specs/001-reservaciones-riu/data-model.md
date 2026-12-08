# Modelo de datos — Reservaciones Riu

**Motor:** MongoDB · **Colecciones de dominio:** 5 · **Identificadores:** `ObjectId`

## Colecciones

| Entidad | Colección | Función |
|---|---|---|
| Cliente | `clientes` | Datos de contacto y búsqueda por teléfono. |
| TipoHabitacion | `tipos_habitacion` | Catálogo de tipos y tarifa vigente. |
| Habitacion | `habitaciones` | Inventario y referencia al tipo. |
| Reservacion | `reservaciones` | Estancia, cliente snapshot, habitaciones y saldo. |
| Pago | `pagos` | Cada abono como documento consultable por reservación. |

No se genera un folio consecutivo ni se crea `counters`. MongoDB asigna `_id` a cada reservación y ese identificador se usa en las rutas, enlaces, búsquedas e historial.

```mermaid
erDiagram
  CLIENTES ||--o{ RESERVACIONES : "cliente_id + snapshot"
  TIPOS_HABITACION ||--o{ HABITACIONES : "tipo_id"
  RESERVACIONES ||--o{ PAGOS : "reservacion_id"
  RESERVACIONES {
    ObjectId _id PK
    object cliente
    array habitaciones "snapshot"
    date fecha_entrada
    date fecha_salida
    string estado
    decimal total
    decimal pagado
    decimal saldo
  }
  PAGOS {
    ObjectId _id PK
    ObjectId reservacion_id FK
    date fecha_pago
    decimal monto
    string metodo_pago
  }
```

## Documento `reservaciones`

La reservación conserva el snapshot del huésped y de las habitaciones para preservar los datos históricos. Las habitaciones son un arreglo embebido porque se consultan como parte de la estancia. Los pagos son documentos independientes en `pagos`; `pagado` y `saldo` son totales de lectura rápida que se actualizan al registrar cada pago.

```js
{
  _id: ObjectId,
  cliente: {
    cliente_id: ObjectId,
    nombre: "Ana",
    apellido: "Ejemplo",
    email: "ana@example.com",
    codigo_pais: "52",
    telefono: "6141234567"
  },
  fecha_reservacion: ISODate("2026-11-16T18:00:00Z"),
  fecha_entrada: ISODate("2026-12-20T00:00:00Z"),
  fecha_salida: ISODate("2026-12-22T00:00:00Z"),
  noches: 2,
  estado: "Pendiente",
  habitaciones: [{
    habitacion_id: ObjectId,
    numero: "204",
    tipo_nombre: "Suite",
    precio_noche: Decimal128("1160.00"),
    iva_porcentaje: 16
  }],
  reembolsos: [],
  cancelacion: null,
  total: Decimal128("2320.00"),
  pagado: Decimal128("0.00"),
  saldo: Decimal128("2320.00"),
  creada_en: ISODate("2026-11-16T18:00:00Z"),
  actualizada_en: null
}
```

## Documento `pagos`

```js
{
  _id: ObjectId,
  reservacion_id: ObjectId,
  fecha_pago: ISODate("2026-11-16T18:05:00Z"),
  monto: Decimal128("500.00"),
  metodo_pago: "Tarjeta", // Efectivo | Tarjeta | Transferencia
  referencia: "autorización opcional"
}
```

`pagos.reservacion_id` apunta al `_id` de la reserva. Al dar de alta un pago, el servicio verifica el estado y el saldo; guarda el pago y actualiza `pagado`/`saldo` con una condición atómica sobre la reservación. Si el saldo cambió o la actualización falla, elimina el documento de pago para no conservar un abono rechazado. El sistema es local y usa un solo proceso Node, sin requerir transacciones multi-documento de MongoDB.

El abono inicial sigue el mismo esquema: se crea la reservación con sus totales y después se inserta un documento en `pagos`; si falla ese insert, se elimina la reservación recién creada. Los cambios de fechas conservan la regla de que el nuevo total no puede ser menor que `pagado`.

## Validación e índices

MongoDB aplica `$jsonSchema` estricto a las cinco colecciones. `clientes.telefono` guarda de 7 a 10 dígitos nacionales planos; `codigo_pais` guarda la lada por separado. Los importes son `Decimal128`, y las fechas se almacenan como `Date` UTC.

Una reservación nueva debe tener entrada hoy o en una fecha futura. La regla también se valida en el servicio al editar fechas, y el formulario usa hoy como fecha mínima; una estancia histórica existente aún puede consultarse o cancelarse.

Índices principales:

- `clientes`: correo único y `{ codigo_pais: 1, telefono: 1 }` parcial para búsqueda telefónica.
- `tipos_habitacion`: nombre único.
- `habitaciones`: número único y `{ "tipo.tipo_id": 1, estado: 1 }`.
- `reservaciones`: rango de fechas, habitación/estado, estado/fecha, cliente/historial y saldo pendiente.
- `pagos`: `{ reservacion_id: 1, fecha_pago: -1 }` para mostrar pagos por reserva.

El cliente legado puede carecer de lada. La búsqueda por México (`52`) contempla temporalmente `codigo_pais: null` o ausente cuando el teléfono plano coincide; las nuevas altas siempre guardan la lada.

## Compatibilidad con documentos existentes

`npm run db:init` crea o actualiza estas cinco colecciones. Si encuentra reservaciones del diseño anterior, mueve cada elemento de `reservaciones.pagos[]` a `pagos` conservando su ObjectId como `_id`, retira el folio y el arreglo embebido, elimina el índice anterior del folio y finalmente quita la colección auxiliar `counters`. Los documentos de pago migrados conservan `reservacion_id` y fecha, monto, método y referencia.
