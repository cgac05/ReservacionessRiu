const { Schema, model } = require('mongoose');
const Cliente = require('./cliente.model');
const { ObjectId, Decimal128 } = Schema.Types;

const subdocumentOptions = { _id: false, versionKey: false, strict: 'throw' };

const habitacionSchema = new Schema({
  habitacion_id: { type: ObjectId, ref: 'Habitacion', required: [true, 'El identificador de habitación es obligatorio'] },
  numero: { type: String, required: [true, 'El número de habitación es obligatorio'] },
  tipo_nombre: { type: String, required: [true, 'El nombre del tipo de habitación es obligatorio'] },
  precio_noche: { type: Decimal128, required: [true, 'El precio por noche es obligatorio'] },
  iva_porcentaje: {
    type: Number,
    validate: [Number.isInteger, 'El porcentaje de IVA debe ser un número entero'],
    min: [0, 'El porcentaje de IVA mínimo es 0'],
    max: [100, 'El porcentaje de IVA máximo es 100']
  }
}, subdocumentOptions);

const reembolsoSchema = new Schema({
  reembolso_id: ObjectId,
  fecha_reembolso: Date,
  monto: Decimal128
}, subdocumentOptions);

const cancelacionSchema = new Schema({
  fecha_cancelacion: Date,
  penalizacion_pct: { type: Number, enum: { values: [25, 50, 100], message: 'La penalización debe ser 25, 50 o 100 por ciento' } },
  monto_reembolso: Decimal128,
  monto_penalizacion: Decimal128
}, subdocumentOptions);

const schema = new Schema({
  cliente: {
    cliente_id: { type: ObjectId, ref: 'Cliente', required: [true, 'El identificador del cliente es obligatorio'] },
    nombre: { type: String, required: [true, 'El nombre del cliente es obligatorio'] },
    apellido: { type: String, required: [true, 'El apellido del cliente es obligatorio'] },
    email: { type: String, required: [true, 'El correo electrónico del cliente es obligatorio'] },
    codigo_pais: { ...Cliente.schema.path('codigo_pais').options },
    telefono: { ...Cliente.schema.path('telefono').options }
  },
  fecha_reservacion: { type: Date, required: [true, 'La fecha de reservación es obligatoria'] },
  fecha_entrada: { type: Date, required: [true, 'La fecha de entrada es obligatoria'] },
  fecha_salida: {
    type: Date,
    required: [true, 'La fecha de salida es obligatoria'],
    validate: {
      validator(value) {
        // En una actualización, la fecha nueva vive en $set y la anterior en el filtro.
        const entrada = this.fecha_entrada ?? this.get?.('fecha_entrada') ?? this.getFilter?.().fecha_entrada;
        return entrada == null || value > new Date(entrada);
      },
      message: 'La fecha de salida debe ser posterior a la fecha de entrada'
    }
  },
  noches: {
    type: Number,
    required: [true, 'La cantidad de noches es obligatoria'],
    validate: [Number.isInteger, 'La cantidad de noches debe ser un número entero'],
    min: [1, 'La estancia mínima es de una noche'],
    max: [365, 'La estancia máxima es de 365 noches']
  },
  estado: {
    type: String,
    required: [true, 'El estado de la reservación es obligatorio'],
    enum: { values: ['Pendiente', 'Confirmada', 'Cancelada', 'Finalizada'], message: 'El estado de la reservación no es válido' },
    default: 'Pendiente'
  },
  habitaciones: {
    type: [habitacionSchema],
    default: undefined,
    required: [true, 'Las habitaciones de la reservación son obligatorias'],
    validate: [
      (value) => value.length >= 1 && value.length <= 10 && value.every((habitacion) => habitacion != null),
      'La reservación debe incluir entre 1 y 10 habitaciones'
    ]
  },
  reembolsos: { type: [reembolsoSchema], default: [] },
  cancelacion: { type: cancelacionSchema, default: null },
  total: { type: Decimal128, required: [true, 'El total es obligatorio'] },
  pagado: { type: Decimal128, required: [true, 'El importe pagado es obligatorio'] },
  saldo: { type: Decimal128, required: [true, 'El saldo es obligatorio'] },
  creada_en: { type: Date, required: [true, 'La fecha de creación es obligatoria'] },
  actualizada_en: { type: Date, default: null }
}, { collection: 'reservaciones', versionKey: false, strict: 'throw' });

schema.virtual('pagos', { ref: 'Pago', localField: '_id', foreignField: 'reservacion_id' });
schema.index({ fecha_entrada: 1, fecha_salida: 1 }, { name: 'ix_reservaciones_rango' });
schema.index({ 'habitaciones.habitacion_id': 1, estado: 1 }, { name: 'ix_reservaciones_habitacion_estado' });
schema.index({ estado: 1, fecha_entrada: -1 }, { name: 'ix_reservaciones_estado_fecha' });
schema.index({ 'cliente.email': 1 }, { name: 'ix_reservaciones_cliente_email' });
schema.index({ 'cliente.cliente_id': 1, fecha_reservacion: -1 }, { name: 'ix_reservaciones_cliente_historial' });
schema.index({ saldo: 1 }, { partialFilterExpression: { saldo: { $gt: 0 } }, name: 'ix_reservaciones_saldo_pendiente' });

module.exports = model('Reservacion', schema);
