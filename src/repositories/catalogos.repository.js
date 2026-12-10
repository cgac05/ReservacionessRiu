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

/**
 * Construye el acceso a tipos y habitaciones mediante Mongoose.
 * @returns {Object} Consultas y escrituras asíncronas de catálogo.
 * @throws {AppError} Las operaciones traducen errores de persistencia y bloquean bajas con referencias.
 */
function createCatalogosRepository() {
  return {
    /**
     * Consulta los tipos por nombre.
     * @param {boolean} [includeInactive] Incluye tipos inactivos.
     * @returns {Promise<*>} Lista de tipos.
     * @throws {AppError} Si falla la operación de persistencia.
     */
    listTypes: (includeInactive = false) => operation('listTypes', () => TipoHabitacion.find(includeInactive ? {} : { activo: true })
      .select('nombre descripcion capacidad precio_por_noche activo').sort({ nombre: 1 }).lean()),
    /**
     * Inserta un tipo de habitación.
     * @param {Object} type Campos del tipo.
     * @returns {Promise<*>} Resultado con insertedId.
     * @throws {AppError} Si falla la operación de persistencia.
     */
    createType: (type) => operation('createType', async () => {
      const { _id } = await TipoHabitacion.create(type);
      return { insertedId: _id };
    }),
    /**
     * Consulta el inventario vigente y expone el nombre de cada tipo.
     * @returns {Promise<*>} Lista para la vista de habitaciones.
     * @throws {AppError} Si falla la operación de persistencia.
     */
    listRooms: () => operation('listRooms', async () => {
      const rooms = await roomsWithType({ estado: { $ne: 'Baja' } });
      return rooms.map((room) => ({ ...room, tipo: room.tipo?.tipo_id?.nombre ?? room.tipo?.nombre }));
    }),
    /**
     * Consulta inventario con el tipo poblado.
     * @param {Object} filter Filtro validado de inventario.
     * @returns {Promise<*>} Habitaciones ordenadas por número.
     * @throws {AppError} Si falla la operación de persistencia.
     */
    listRoomsWithType: (filter) => operation('listRoomsWithType', () => roomsWithType(filter)),
    /**
     * Crea la habitación y guarda el nombre del tipo activo.
     * @param {Object} room Datos de la habitación con numero, piso y tipoId.
     * @returns {Promise<*>} Resultado con acknowledged y, al insertar, insertedId.
     * @throws {AppError} Si falla la operación de persistencia.
     */
    createRoom: ({ numero, piso, tipoId }) => operation('createRoom', async () => {
      const type = await TipoHabitacion.findOne({ _id: tipoId, activo: true }).select('nombre').lean();
      if (!type) return { acknowledged: false };
      const { _id } = await Habitacion.create({ numero, piso, tipo: { tipo_id: type._id, nombre: type.nombre } });
      return { acknowledged: true, insertedId: _id };
    }),
    /**
     * Consulta el detalle de un tipo.
     * @param {string|Object} id Identificador del tipo.
     * @returns {Promise<*>} Tipo plano o null.
     * @throws {AppError} Si falla la operación de persistencia.
     */
    findTypeById: (id) => operation('findTypeById', () => TipoHabitacion.findById(id).lean()),
    /**
     * Actualiza un tipo y los nombres copiados en sus habitaciones en una transacción.
     * @param {string} id Identificador del tipo.
     * @param {Object} values Campos editables.
     * @returns {Promise<*>} Tipo actualizado o null.
     * @throws {AppError} Si falla la operación de persistencia.
     */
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
    /**
     * Elimina un tipo sin referencias de inventario.
     * @param {string} id Identificador del tipo.
     * @returns {Promise<*>} Resultado con deletedCount.
     * @throws {AppError} Si falla la operación de persistencia.
     */
    deleteType: (id) => operation('deleteType', async () => {
      if (await Habitacion.exists({ 'tipo.tipo_id': id })) {
        throw new AppError('El tipo está asignado a habitaciones', 409, 'IN_USE');
      }
      return TipoHabitacion.deleteOne({ _id: id });
    }),
    /**
     * Consulta una habitación.
     * @param {string|Object} id Identificador de habitación.
     * @returns {Promise<*>} Habitación plana o null.
     * @throws {AppError} Si falla la operación de persistencia.
     */
    findRoomById: (id) => operation('findRoomById', () => Habitacion.findById(id).lean()),
    /**
     * Actualiza la habitación y su referencia de tipo.
     * @param {string} id Identificador de habitación.
     * @param {Object} values Campos editables con tipoId.
     * @returns {Promise<*>} Habitación actualizada o null.
     * @throws {AppError} Si falla la operación de persistencia.
     */
    updateRoom: (id, { tipoId, ...values }) => operation('updateRoom', async () => {
      const type = await TipoHabitacion.findOne({ _id: tipoId, activo: true }).select('nombre').lean();
      if (!type) throw new AppError('El tipo de habitación no está activo', 400, 'INVALID_ROOM_TYPE');
      return Habitacion.findByIdAndUpdate(
        id, { $set: { ...values, tipo: { tipo_id: type._id, nombre: type.nombre } } }, updateOptions
      ).lean();
    }),
    /**
     * Borra una habitación sin referencias en reservas activas.
     * @param {string} id Identificador de habitación.
     * @returns {Promise<*>} Resultado con deletedCount.
     * @throws {AppError} Si falla la operación de persistencia.
     */
    deleteRoom: (id) => operation('deleteRoom', async () => {
      if (await Reservacion.exists({ 'habitaciones.habitacion_id': id, estado: { $in: ['Pendiente', 'Confirmada'] } })) {
        throw new AppError('La habitación tiene reservaciones activas', 409, 'IN_USE');
      }
      return Habitacion.deleteOne({ _id: id });
    })
  };
}

module.exports = { createCatalogosRepository };
