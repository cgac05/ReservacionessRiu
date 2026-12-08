const cliente = { bsonType: 'object', required: ['cliente_id', 'nombre', 'apellido', 'email'], additionalProperties: false,
  properties: { cliente_id: { bsonType: 'objectId' }, nombre: { bsonType: 'string', maxLength: 100 }, apellido: { bsonType: 'string', maxLength: 100 }, email: { bsonType: 'string', maxLength: 150 }, codigo_pais: { bsonType: ['string', 'null'], enum: ['1', '34', '502', '501', '504', '503', '505', '506', '507', '57', '58', '593', '51', '56', '54', '55', '52', null] }, telefono: { bsonType: ['string', 'null'], maxLength: 10, pattern: '^\\d{7,10}$' } } };
const habitaciones = { bsonType: 'array', minItems: 1, items: { bsonType: 'object', required: ['habitacion_id', 'numero', 'tipo_nombre', 'precio_noche'], additionalProperties: false,
  properties: { habitacion_id: { bsonType: 'objectId' }, numero: { bsonType: 'string', maxLength: 10 }, tipo_nombre: { bsonType: 'string', maxLength: 50 }, precio_noche: { bsonType: 'decimal' }, iva_porcentaje: { bsonType: 'int', minimum: 0, maximum: 100 } } } };
const reembolsos = { bsonType: 'array', items: { bsonType: 'object', required: ['reembolso_id', 'fecha_reembolso', 'monto'], additionalProperties: false,
  properties: { reembolso_id: { bsonType: 'objectId' }, fecha_reembolso: { bsonType: 'date' }, monto: { bsonType: 'decimal' } } } };
const cancelacion = { bsonType: ['object', 'null'], required: ['fecha_cancelacion', 'penalizacion_pct', 'monto_reembolso', 'monto_penalizacion'], additionalProperties: false,
  properties: { fecha_cancelacion: { bsonType: 'date' }, penalizacion_pct: { enum: [25, 50, 100] }, monto_reembolso: { bsonType: 'decimal' }, monto_penalizacion: { bsonType: 'decimal' } } };
module.exports = {
  bsonType: 'object', required: ['cliente', 'fecha_entrada', 'fecha_salida', 'noches', 'estado', 'habitaciones', 'reembolsos', 'cancelacion', 'total', 'pagado', 'saldo', 'fecha_reservacion', 'creada_en'], additionalProperties: false,
  properties: {
    _id: { bsonType: 'objectId' }, cliente,
    fecha_reservacion: { bsonType: 'date' }, fecha_entrada: { bsonType: 'date' }, fecha_salida: { bsonType: 'date' }, noches: { bsonType: 'int', minimum: 1 },
    estado: { enum: ['Pendiente', 'Confirmada', 'Cancelada', 'Finalizada'] }, habitaciones, reembolsos, cancelacion,
    total: { bsonType: 'decimal' }, pagado: { bsonType: 'decimal' }, saldo: { bsonType: 'decimal' }, creada_en: { bsonType: 'date' }, actualizada_en: { bsonType: ['date', 'null'] }
  }
};
