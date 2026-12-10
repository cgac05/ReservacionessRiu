const { ObjectId } = require('mongoose').Types;
const { AppError } = require('../lib/errors');
const { toCents, fromCents, decimalCents } = require('../lib/dinero');

const methods = new Set(['Efectivo', 'Tarjeta', 'Transferencia']);

function createPagosService(reservationsRepository, paymentsRepository) {
  return {
    async getPayment(reservationId, id) {
      const payment = await paymentsRepository.findByReservationAndId(reservationId, id);
      if (!payment) throw new AppError('No se encontró el pago', 404, 'PAYMENT_NOT_FOUND');
      return payment;
    },
    async get(id) {
      if (!/^[a-f\d]{24}$/i.test(id)) throw new AppError('Identificador de reservación inválido', 400, 'INVALID_ID');
      const reservation = await reservationsRepository.findForPayment(id);
      if (!reservation) throw new AppError('No se encontró la reservación', 404, 'RESERVATION_NOT_FOUND');
      reservation.pagos = await paymentsRepository.byReservation(reservation._id);
      return reservation;
    },
    async register(id, input) {
      if (!/^[a-f\d]{24}$/i.test(id)) throw new AppError('Identificador de reservación inválido', 400, 'INVALID_ID');
      const cents = toCents(input.monto, 'monto');
      const metodo = String(input.metodo_pago || '');
      const referencia = String(input.referencia || '').trim();
      if (cents <= 0n || cents > 9999999999n || !methods.has(metodo) || referencia.length > 50) throw new AppError('Revisa el monto, método y referencia del pago', 400, 'INVALID_PAYMENT');
      const reservation = await reservationsRepository.findForPayment(id);
      if (!reservation) throw new AppError('No se encontró la reservación', 404, 'RESERVATION_NOT_FOUND');
      if (!['Pendiente', 'Confirmada'].includes(reservation.estado)) throw new AppError('La reservación no acepta pagos en su estado actual', 409, 'INVALID_RESERVATION_STATE');
      if (cents > decimalCents(reservation.saldo)) throw new AppError('El pago excede el saldo pendiente', 400, 'PAYMENT_EXCEEDS_BALANCE');
      const payment = { _id: new ObjectId(), reservacion_id: reservation._id, fecha_pago: new Date(), monto: fromCents(cents), metodo_pago: metodo, referencia: referencia || null };
      await paymentsRepository.insert(payment);
      try {
        const result = await reservationsRepository.applyPayment(id, payment);
        if (!result.modifiedCount) throw new AppError('El saldo cambió; actualiza la página e intenta de nuevo', 409, 'BALANCE_CHANGED');
        return payment;
      } catch (error) {
        await paymentsRepository.deleteById(payment._id);
        throw error;
      }
    }
  };
}

module.exports = { createPagosService };
