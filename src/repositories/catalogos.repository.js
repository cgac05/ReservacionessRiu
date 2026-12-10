const TipoHabitacion = require('../models/tipo-habitacion.model');
const Habitacion = require('../models/habitacion.model');
const Reservacion = require('../models/reservacion.model');
const { AppError } = require('../lib/errors');
const { operation } = require('./common');

const updateOptions = { new: true, runValidators: true, context: 'query' };

function roomsWithType(filter) {
  return Habitacion.find(filter).select('numero piso estado tipo')
    .populate('tipo.tipo_id', 'nombre precio_por_noche').sort({ numero: 1 }).lean();
}

function createCatalogosRepository() {
  return {
    listTypes: (includeInactive = false) => operation('listTypes', () => TipoHabitacion.find(includeInactive ? {} : { activo: true })
      .select('nombre descripcion capacidad precio_por_noche activo').sort({ nombre: 1 }).lean()),
    createType: (type) => operation('createType', async () => {
      const { _id } = await TipoHabitacion.create(type);
      return { insertedId: _id };
    }),
    listRooms: () => operation('listRooms', async () => {
      const rooms = await roomsWithType({ estado: { $ne: 'Baja' } });
      return rooms.map((room) => ({ ...room, tipo: room.tipo?.tipo_id?.nombre ?? room.tipo?.nombre }));
    }),
    listRoomsWithType: (filter) => operation('listRoomsWithType', () => roomsWithType(filter)),
    createRoom: ({ numero, piso, tipoId }) => operation('createRoom', async () => {
      const type = await TipoHabitacion.findOne({ _id: tipoId, activo: true }).select('nombre').lean();
      if (!type) return { acknowledged: false };
      const { _id } = await Habitacion.create({ numero, piso, tipo: { tipo_id: type._id, nombre: type.nombre } });
      return { acknowledged: true, insertedId: _id };
    }),
    findTypeById: (id) => operation('findTypeById', () => TipoHabitacion.findById(id).lean()),
    updateType: (id, values) => operation('updateType', () => TipoHabitacion.db.transaction(async (session) => {
      const type = await TipoHabitacion.findByIdAndUpdate(id, { $set: values }, { ...updateOptions, session }).lean();
      if (type && values.nombre !== undefined) {
        await Habitacion.updateMany(
          { 'tipo.tipo_id': type._id, 'tipo.nombre': { $ne: type.nombre } },
          { $set: { 'tipo.nombre': type.nombre } },
          { session, runValidators: true }
        );
      }
      return type;
    })),
    deleteType: (id) => operation('deleteType', async () => {
      if (await Habitacion.exists({ 'tipo.tipo_id': id })) {
        throw new AppError('El tipo está asignado a habitaciones', 409, 'IN_USE');
      }
      return TipoHabitacion.deleteOne({ _id: id });
    }),
    findRoomById: (id) => operation('findRoomById', () => Habitacion.findById(id).lean()),
    updateRoom: (id, { tipoId, ...values }) => operation('updateRoom', async () => {
      const type = await TipoHabitacion.findOne({ _id: tipoId, activo: true }).select('nombre').lean();
      if (!type) throw new AppError('El tipo de habitación no está activo', 400, 'INVALID_ROOM_TYPE');
      return Habitacion.findByIdAndUpdate(
        id, { $set: { ...values, tipo: { tipo_id: type._id, nombre: type.nombre } } }, updateOptions
      ).lean();
    }),
    deleteRoom: (id) => operation('deleteRoom', async () => {
      if (await Reservacion.exists({ 'habitaciones.habitacion_id': id, estado: { $in: ['Pendiente', 'Confirmada'] } })) {
        throw new AppError('La habitación tiene reservaciones activas', 409, 'IN_USE');
      }
      return Habitacion.deleteOne({ _id: id });
    })
  };
}

module.exports = { createCatalogosRepository };
