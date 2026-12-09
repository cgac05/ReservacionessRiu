const { Schema, model } = require('mongoose');

const schema = new Schema({
  reservacion_id: { type: Schema.Types.ObjectId, ref: 'Reservacion', required: [true, 'La reservación del pago es obligatoria'] },
  fecha_pago: { type: Date, required: [true, 'La fecha de pago es obligatoria'], default: Date.now },
  monto: {
    type: Schema.Types.Decimal128,
    required: [true, 'El monto del pago es obligatorio'],
    validate: [(value) => /^(?=.*[1-9])\d+(?:\.\d{1,2})?$/.test(value.toString()), 'El monto del pago debe ser positivo y tener hasta dos decimales']
  },
  metodo_pago: {
    type: String,
    required: [true, 'El método de pago es obligatorio'],
    enum: { values: ['Efectivo', 'Tarjeta', 'Transferencia'], message: 'El método de pago no es válido' }
  },
  referencia: { type: String, trim: true, maxlength: [50, 'La referencia admite hasta 50 caracteres'], default: null }
}, { collection: 'pagos', versionKey: false, strict: 'throw' });

schema.index({ reservacion_id: 1, fecha_pago: -1 }, { name: 'ix_pagos_reservacion_fecha' });

module.exports = model('Pago', schema);
