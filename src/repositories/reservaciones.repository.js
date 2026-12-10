const { ObjectId, Decimal128 } = require('mongoose').Types;
const { operation } = require('./common');
const { reservationOverlapFilter } = require('../lib/fechas');
const Reservacion = require('../models/reservacion.model');
const Habitacion = require('../models/habitacion.model');
const TipoHabitacion = require('../models/tipo-habitacion.model');
require('../models/pago.model');

/**
 * Construye el acceso a reservaciones y disponibilidad mediante Mongoose.
 * @returns {Object} Consultas, agregaciones y escrituras condicionales asíncronas.
 * @throws {AppError} Las operaciones traducen errores de validación, conversión o persistencia.
 */
function createReservacionesRepository() {
  const occupiedRooms = (start, end, excludeId) => Reservacion.distinct('habitaciones.habitacion_id', {
    estado: { $in: ['Pendiente', 'Confirmada'] },
    ...reservationOverlapFilter(start, end),
    ...(excludeId ? { _id: { $ne: excludeId } } : {})
  });
  return {
    /**
     * Devuelve identificadores de habitaciones ocupadas en un rango.
     * @param {Date} start Entrada.
     * @param {Date} end Salida.
     * @param {string} [excludeId] Reserva que se excluye al editar.
     * @returns {Promise<*>} Identificadores únicos.
     * @throws {AppError} Si falla la operación de persistencia.
     */
    findOverlappingRoomIds: (start, end, excludeId) => operation('findOverlappingRoomIds', () => occupiedRooms(start, end, excludeId)),
    /**
     * Lista habitaciones disponibles en el rango y tipo indicados.
     * @param {Date} start Entrada.
     * @param {Date} end Salida.
     * @param {string} [typeId] Tipo de habitación.
     * @returns {Promise<*>} Habitaciones planas ordenadas por número.
     * @throws {AppError} Si falla la operación de persistencia.
     */
    findAvailableRooms: (start, end, typeId) => operation('findAvailableRooms', async () => {
      const occupied = await occupiedRooms(start, end);
      const filter = { _id: { $nin: occupied }, estado: 'Disponible' };
      if (typeId) filter['tipo.tipo_id'] = typeId;
      const rooms = await Habitacion.find(filter).sort({ numero: 1 }).populate({
        path: 'tipo.tipo_id',
        model: TipoHabitacion,
        select: 'nombre',
        transform: (type, id) => type ?? { _id: id }
      }).lean();
      return rooms.map((room) => {
        const type = room.tipo?.tipo_id;
        if (!type) return room;
        return { ...room, tipo: { ...room.tipo, tipo_id: type._id, nombre: type.nombre ?? room.tipo.nombre } };
      });
    }),
    /**
     * Consulta las habitaciones disponibles y sus tarifas vigentes.
     * @param {Object[]} roomIds Identificadores BSON de las habitaciones.
     * @returns {Promise<*>} Documentos con número, nombre de tipo y tarifa.
     * @throws {AppError} Si falla la operación de persistencia.
     */
    findRoomsForReservation: (roomIds) => operation('findRoomsForReservation', () => Habitacion.aggregate([
      { $match: { _id: { $in: roomIds }, estado: 'Disponible' } },
      { $lookup: { from: 'tipos_habitacion', localField: 'tipo.tipo_id', foreignField: '_id', as: '_tipo' } },
      { $unwind: '$_tipo' }, { $match: { '_tipo.activo': true } },
      { $project: { numero: 1, 'tipo.nombre': 1, '_tipo.precio_por_noche': 1 } }
    ])),
    /**
     * Guarda una reservación validada por el modelo.
     * @param {Object} document Datos de la estancia.
     * @returns {Promise<*>} Resultado con insertedId.
     * @throws {AppError} Si falla la operación de persistencia.
     */
    insert: (document) => operation('insertReservation', async () => {
      const { _id } = await Reservacion.create(document);
      return { insertedId: _id };
    }),
    /**
     * Borra una reservación en una compensación de alta fallida.
     * @param {string|Object} id Identificador de la reservación.
     * @returns {Promise<*>} Resultado con deletedCount.
     * @throws {AppError} Si falla la operación de persistencia.
     */
    deleteById: (id) => operation('deleteReservation', () => Reservacion.deleteOne({ _id: id })),
    /**
     * Consulta la reservación para editar.
     * @param {string} id Identificador de la reservación.
     * @returns {Promise<*>} Reservación plana o null.
     * @throws {AppError} Si falla la operación de persistencia.
     */
    findForEdit: (id) => operation('findReservationForEdit', () => Reservacion.findById(id).lean()),
    /**
     * Puebla cliente, habitaciones y pagos de una reservación.
     * @param {string} id Identificador de la reservación.
     * @returns {Promise<*>} Detalle plano o null.
     * @throws {AppError} Si falla la operación de persistencia.
     */
    findDetail: (id) => operation('findReservationDetail', () => Reservacion.findById(id)
      .populate('cliente.cliente_id', 'nombre apellido email telefono codigo_pais')
      .populate('habitaciones.habitacion_id', 'numero piso estado')
      .populate({ path: 'pagos', options: { sort: { fecha_pago: 1 } } }).lean()),
    /**
     * Consulta el total y las últimas cinco reservaciones de un huésped.
     * @param {string|Object} clientId Identificador del huésped.
     * @returns {Promise<*>} Objeto con count y reservations.
     * @throws {AppError} Si falla la operación de persistencia.
     */
    historyByClient: (clientId) => operation('historyByClient', async () => {
      const filter = { 'cliente.cliente_id': clientId };
      const [count, rows] = await Promise.all([
        Reservacion.countDocuments(filter),
        Reservacion.find(filter).select('fecha_entrada fecha_salida estado total pagado')
          .sort({ fecha_reservacion: -1 }).limit(5).lean()
      ]);
      return { count, reservations: rows };
    }),
    /**
     * Escribe si el estado, las fechas y lo pagado continúan vigentes.
     * @param {string} id Identificador de la reservación.
     * @param {Object} expected Valores esperados de concurrencia.
     * @param {Object} update Campos para actualizar.
     * @returns {Promise<*>} Resultado con modifiedCount.
     * @throws {AppError} Si falla la operación de persistencia.
     */
    updateReservation: (id, expected, update) => operation('updateReservation', () => Reservacion.updateOne({
      _id: id, estado: expected.estado, fecha_entrada: expected.fecha_entrada, fecha_salida: expected.fecha_salida, pagado: expected.pagado
    }, { $set: update }, { runValidators: true })),
    /**
     * Consulta la reservación y su saldo antes de registrar un abono.
     * @param {string} id Identificador de la reservación.
     * @returns {Promise<*>} Reservación plana o null.
     * @throws {AppError} Si falla la operación de persistencia.
     */
    findForPayment: (id) => operation('findReservationForPayment', () => Reservacion.findById(id).lean()),
    /**
     * Incrementa el monto pagado y resta del saldo de una reserva activa.
     * @param {string} id Identificador de la reservación.
     * @param {Object} payment Pago con monto Decimal128.
     * @returns {Promise<*>} Resultado con modifiedCount.
     * @throws {AppError} Si falla la operación de persistencia.
     */
    applyPayment: (id, payment) => operation('applyPaymentToReservation', () => Reservacion.updateOne(
      { _id: id, estado: { $in: ['Pendiente', 'Confirmada'] }, saldo: { $gte: payment.monto } },
      { $inc: { pagado: payment.monto, saldo: Decimal128.fromString(`-${payment.monto.toString()}`) }, $set: { actualizada_en: new Date() } },
      { runValidators: true }
    )),
    /**
     * Proyecta la copia del huésped almacenada en la reservación.
     * @param {string} id Identificador de la reservación.
     * @returns {Promise<*>} Documento con cliente o null.
     * @throws {AppError} Si falla la operación de persistencia.
     */
    findClientByReservation: (id) => operation('findReservationClient', () => Reservacion.findById(id).select('cliente').lean()),
    /**
     * Agrega y pagina reservaciones con los filtros permitidos.
     * @param {Object} filters Fechas, tipo, identificador, estados, indicador de saldo y paginación.
     * @returns {Promise<*>} Filas, total y páginas.
     * @throws {AppError} Si falla la operación de persistencia.
     */
    list: (filters) => operation('listReservations', async () => {
      const match = {};
      if (filters.desde) match.fecha_entrada = { ...match.fecha_entrada, $gte: filters.desde };
      if (filters.hasta) match.fecha_salida = { ...match.fecha_salida, $lte: filters.hasta };
      if (filters.tipo) match['habitaciones.tipo_nombre'] = filters.tipo;
      if (filters.id) match._id = new ObjectId(filters.id);
      if (filters.estados.length) match.estado = { $in: filters.estados };
      if (filters.conSaldo) match.saldo = { $gt: Decimal128.fromString('0.00') };
      const [rows, total] = await Promise.all([Reservacion.aggregate([
        { $match: match }, { $sort: { fecha_entrada: -1 } }, { $skip: (filters.pagina - 1) * filters.porPagina }, { $limit: filters.porPagina },
        { $project: { _id: 1, cliente: { $concat: ['$cliente.nombre', ' ', '$cliente.apellido'] }, entrada: { $dateToString: { format: '%Y-%m-%d', date: '$fecha_entrada' } }, salida: { $dateToString: { format: '%Y-%m-%d', date: '$fecha_salida' } }, noches: 1, habitaciones: '$habitaciones.numero', tipos: { $setUnion: ['$habitaciones.tipo_nombre', []] }, estado: 1, total: 1, pagado: 1, saldo: 1 } }
      ]), Reservacion.countDocuments(match)]);
      return { rows, total, pagina: filters.pagina, paginas: Math.max(1, Math.ceil(total / filters.porPagina)) };
    })
  };
}

module.exports = { createReservacionesRepository };
