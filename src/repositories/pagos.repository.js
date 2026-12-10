const Pago = require('../models/pago.model');
const { operation } = require('./common');

function createPagosRepository() {
  return {
    insert: (payment) => operation('insertPayment', async () => {
      const { _id } = await Pago.create(payment);
      return { insertedId: _id };
    }),
    deleteById: (id) => operation('deletePayment', () => Pago.deleteOne({ _id: id })),
    findByReservationAndId: (reservationId, id) => operation('findReservationPayment', () => Pago.findOne({
      _id: id, reservacion_id: reservationId
    }).lean()),
    byReservation: (reservationId) => operation('listReservationPayments', () => Pago.find({ reservacion_id: reservationId }).sort({ fecha_pago: 1 }).lean())
  };
}

module.exports = { createPagosRepository };
