module.exports = {
  bsonType: 'object',
  required: ['_id', 'reservacion_id', 'fecha_pago', 'monto', 'metodo_pago'],
  additionalProperties: false,
  properties: {
    _id: { bsonType: 'objectId' },
    reservacion_id: { bsonType: 'objectId' },
    fecha_pago: { bsonType: 'date' },
    monto: { bsonType: 'decimal' },
    metodo_pago: { enum: ['Efectivo', 'Tarjeta', 'Transferencia'] },
    referencia: { bsonType: ['string', 'null'], maxLength: 50 }
  }
};
