const { ObjectId, Decimal128 } = require('mongoose').Types;
const { operation } = require('./common');
const { reservationOverlapFilter } = require('../lib/fechas');

function createReservacionesRepository(db) {
  const reservations = db.collection('reservaciones');
  const byId = (id) => new ObjectId(id);
  return {
    findOverlappingRoomIds: (start, end, excludeId) => operation('findOverlappingRoomIds', () => reservations.distinct('habitaciones.habitacion_id', {
      estado: { $in: ['Pendiente', 'Confirmada'] }, ...reservationOverlapFilter(start, end), ...(excludeId ? { _id: { $ne: byId(excludeId) } } : {})
    })),
    findAvailableRooms: async (start, end, typeId) => operation('findAvailableRooms', async () => {
      const occupied = await reservations.distinct('habitaciones.habitacion_id', {
        estado: { $in: ['Pendiente', 'Confirmada'] }, ...reservationOverlapFilter(start, end)
      });
      const filter = { _id: { $nin: occupied }, estado: 'Disponible' };
      if (typeId) filter['tipo.tipo_id'] = new ObjectId(typeId);
      return db.collection('habitaciones').find(filter).sort({ numero: 1 }).toArray();
    }),
    findRoomsForReservation: (roomIds) => operation('findRoomsForReservation', () => db.collection('habitaciones').aggregate([
      { $match: { _id: { $in: roomIds }, estado: 'Disponible' } },
      { $lookup: { from: 'tipos_habitacion', localField: 'tipo.tipo_id', foreignField: '_id', as: '_tipo' } },
      { $unwind: '$_tipo' }, { $match: { '_tipo.activo': true } },
      { $project: { numero: 1, 'tipo.nombre': 1, '_tipo.precio_por_noche': 1 } }
    ]).toArray()),
    insert: (document) => operation('insertReservation', () => reservations.insertOne(document)),
    deleteById: (id) => operation('deleteReservation', () => reservations.deleteOne({ _id: byId(id) })),
    findForEdit: (id) => operation('findReservationForEdit', () => reservations.findOne({ _id: byId(id) })),
    historyByClient: (clientId) => operation('historyByClient', async () => {
      const filter = { 'cliente.cliente_id': clientId };
      const [count, rows] = await Promise.all([
        reservations.countDocuments(filter),
        reservations.find(filter, { projection: { _id: 1, fecha_entrada: 1, fecha_salida: 1, estado: 1, total: 1, pagado: 1 } })
          .sort({ fecha_reservacion: -1 }).limit(5).toArray()
      ]);
      return { count, reservations: rows };
    }),
    updateReservation: (id, expected, update) => operation('updateReservation', () => reservations.updateOne({
      _id: byId(id), estado: expected.estado, fecha_entrada: expected.fecha_entrada, fecha_salida: expected.fecha_salida, pagado: expected.pagado
    }, { $set: update })),
    findForPayment: (id) => operation('findReservationForPayment', () => reservations.findOne({ _id: byId(id) })),
    applyPayment: (id, payment) => operation('applyPaymentToReservation', () => reservations.updateOne(
      { _id: byId(id), estado: { $in: ['Pendiente', 'Confirmada'] }, saldo: { $gte: payment.monto } },
      { $inc: { pagado: payment.monto, saldo: Decimal128.fromString(`-${payment.monto.toString()}`) }, $set: { actualizada_en: new Date() } }
    )),
    findClientByReservation: (id) => operation('findReservationClient', () => reservations.findOne({ _id: byId(id) }, { projection: { cliente: 1 } })),
    list: (filters) => operation('listReservations', async () => {
      const match = {};
      if (filters.desde) match.fecha_entrada = { ...match.fecha_entrada, $gte: filters.desde };
      if (filters.hasta) match.fecha_salida = { ...match.fecha_salida, $lte: filters.hasta };
      if (filters.tipo) match['habitaciones.tipo_nombre'] = filters.tipo;
      if (filters.id) match._id = new ObjectId(filters.id);
      if (filters.estados.length) match.estado = { $in: filters.estados };
      if (filters.conSaldo) match.saldo = { $gt: Decimal128.fromString('0.00') };
      const [rows, total] = await Promise.all([reservations.aggregate([
        { $match: match }, { $sort: { fecha_entrada: -1 } }, { $skip: (filters.pagina - 1) * filters.porPagina }, { $limit: filters.porPagina },
        { $project: { _id: 1, cliente: { $concat: ['$cliente.nombre', ' ', '$cliente.apellido'] }, entrada: { $dateToString: { format: '%Y-%m-%d', date: '$fecha_entrada' } }, salida: { $dateToString: { format: '%Y-%m-%d', date: '$fecha_salida' } }, noches: 1, habitaciones: '$habitaciones.numero', tipos: { $setUnion: ['$habitaciones.tipo_nombre', []] }, estado: 1, total: 1, pagado: 1, saldo: 1 } }
      ]).toArray(), reservations.countDocuments(match)]);
      return { rows, total, pagina: filters.pagina, paginas: Math.max(1, Math.ceil(total / filters.porPagina)) };
    })
  };
}

module.exports = { createReservacionesRepository };
