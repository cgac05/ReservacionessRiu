const { Schema, model } = require('mongoose');

const schema = new Schema({
  nombre: { type: String, required: [true, 'El nombre del tipo es obligatorio'], trim: true, maxlength: [50, 'El nombre admite hasta 50 caracteres'] },
  descripcion: { type: String, maxlength: [200, 'La descripción admite hasta 200 caracteres'], default: null },
  capacidad: {
    type: Number,
    required: [true, 'La capacidad es obligatoria'],
    validate: [Number.isInteger, 'La capacidad debe ser un número entero'],
    min: [1, 'La capacidad mínima es 1'],
    max: [20, 'La capacidad máxima es 20']
  },
  precio_por_noche: {
    type: Schema.Types.Decimal128,
    required: [true, 'El precio por noche es obligatorio'],
    validate: [(value) => /^(?=.*[1-9])\d+(?:\.\d{1,2})?$/.test(value.toString()), 'El precio por noche debe ser positivo y tener hasta dos decimales']
  },
  activo: { type: Boolean, required: [true, 'El indicador activo es obligatorio'], default: true }
}, { collection: 'tipos_habitacion', versionKey: false, strict: 'throw' });

schema.index({ nombre: 1 }, { unique: true, name: 'uq_tipos_nombre' });

module.exports = model('TipoHabitacion', schema);
