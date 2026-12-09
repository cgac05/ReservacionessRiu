const { ObjectId } = require('mongoose').Types;
const { operation } = require('./common');

function createPagosRepository(db) {
  const payments = db.collection('pagos');
  return {
    insert: (payment) => operation('insertPayment', () => payments.insertOne(payment)),
    deleteById: (id) => operation('deletePayment', () => payments.deleteOne({ _id: id instanceof ObjectId ? id : new ObjectId(id) })),
    byReservation: (reservationId) => operation('listReservationPayments', () => payments.find({ reservacion_id: reservationId instanceof ObjectId ? reservationId : new ObjectId(reservationId) }).sort({ fecha_pago: 1 }).toArray())
  };
}

module.exports = { createPagosRepository };
