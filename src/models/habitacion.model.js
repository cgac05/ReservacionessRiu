const { Schema, model } = require('mongoose');

const schema = new Schema({
  numero: { type: String, required: [true, 'El número de habitación es obligatorio'], trim: true, maxlength: [10, 'El número admite hasta 10 caracteres'] },
  piso: {
    type: Number,
    required: [true, 'El piso es obligatorio'],
    validate: [Number.isInteger, 'El piso debe ser un número entero'],
    min: [0, 'El piso no puede ser negativo']
  },
  estado: {
    type: String,
    required: [true, 'El estado de la habitación es obligatorio'],
    enum: { values: ['Disponible', 'Mantenimiento', 'Baja'], message: 'El estado de la habitación no es válido' },
    default: 'Disponible'
  },
  tipo: {
    tipo_id: { type: Schema.Types.ObjectId, ref: 'TipoHabitacion', required: [true, 'El identificador del tipo es obligatorio'] },
    nombre: { type: String, required: [true, 'El nombre del tipo es obligatorio'], maxlength: [50, 'El nombre del tipo admite hasta 50 caracteres'] }
  }
}, { collection: 'habitaciones', versionKey: false, strict: 'throw' });

schema.index({ numero: 1 }, { unique: true, name: 'uq_habitaciones_numero' });
schema.index({ 'tipo.tipo_id': 1, estado: 1 }, { name: 'ix_habitaciones_tipo_estado' });

module.exports = model('Habitacion', schema);
