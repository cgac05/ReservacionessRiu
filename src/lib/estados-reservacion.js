const { AppError } = require('./errors');
const { decimalCents } = require('./dinero');

const VALID_STATES = new Set(['Pendiente', 'Confirmada', 'Cancelada', 'Finalizada']);

function validateTransition(reservation, next, now) {
  const current = reservation.estado;
  if (!VALID_STATES.has(next)) throw new AppError('Estado inválido', 400, 'INVALID_STATE');
  if (current === next) return;
  if (current === 'Pendiente' && next === 'Confirmada') {
    if (decimalCents(reservation.pagado) <= 0n) throw new AppError('Registra un pago antes de confirmar', 409, 'PAYMENT_REQUIRED');
    return;
  }
  if ((current === 'Pendiente' || current === 'Confirmada') && next === 'Cancelada') return;
  if (current === 'Confirmada' && next === 'Finalizada') {
    if (now < reservation.fecha_salida) throw new AppError('La estancia todavía no ha terminado', 409, 'STAY_NOT_FINISHED');
    return;
  }
  throw new AppError('Transición de estado no permitida', 409, 'INVALID_TRANSITION');
}

function validateEditedTotal(totalCents, paidCents) {
  if (totalCents < paidCents) throw new AppError('El total nuevo no puede ser menor a los pagos recibidos', 409, 'TOTAL_BELOW_PAID');
}

module.exports = { validateTransition, validateEditedTotal };
