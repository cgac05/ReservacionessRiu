const { Schema, model } = require('mongoose');

const schema = new Schema({
  nombre: { type: String, required: [true, 'El nombre es obligatorio'], trim: true, maxlength: [100, 'El nombre admite hasta 100 caracteres'] },
  apellido: { type: String, required: [true, 'El apellido es obligatorio'], trim: true, maxlength: [100, 'El apellido admite hasta 100 caracteres'] },
  email: {
    type: String,
    required: [true, 'El correo electrónico es obligatorio'],
    trim: true,
    lowercase: true,
    maxlength: [150, 'El correo electrónico admite hasta 150 caracteres'],
    match: [/^[^@\s]+@[^@\s]+\.[^@\s]+$/, 'El correo electrónico no es válido']
  },
  codigo_pais: {
    type: String,
    enum: {
      values: ['1', '34', '502', '501', '504', '503', '505', '506', '507', '57', '58', '593', '51', '56', '54', '55', '52'],
      message: 'El código de país no está admitido'
    },
    default: null
  },
  telefono: { type: String, match: [/^\d{7,10}$/, 'El teléfono debe tener entre 7 y 10 dígitos'], default: null },
  fecha_registro: { type: Date, required: [true, 'La fecha de registro es obligatoria'], default: Date.now }
}, { collection: 'clientes', versionKey: false, strict: 'throw' });

schema.index({ email: 1 }, { unique: true, name: 'uq_clientes_email' });
schema.index({ codigo_pais: 1, telefono: 1 }, {
  partialFilterExpression: { telefono: { $type: 'string' } },
  name: 'ix_clientes_codigo_telefono'
});

module.exports = model('Cliente', schema);
