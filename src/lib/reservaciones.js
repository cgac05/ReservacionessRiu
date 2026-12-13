// Reglas de negocio de las reservaciones. Son cálculos en JavaScript; no consultan la base de datos.
const { ObjectId } = require('mongoose').Types;
const { AppError } = require('./errors');
const { toCents, fromCents, decimalCents } = require('./dinero');
const { parseUtcDate, daysBetween, startOfToday } = require('./fechas');
const { calculateCancellation } = require('./cancelacion');
const { validateTransition, validateEditedTotal } = require('./estados-reservacion');
const { IVA_PORCENTAJE, splitIncludedTax } = require('./impuestos');

const ESTADOS_ACTIVOS = ['Pendiente', 'Confirmada'];
const ESTADOS = ['Pendiente', 'Confirmada', 'Cancelada', 'Finalizada'];
const METODOS_PAGO = ['Efectivo', 'Tarjeta', 'Transferencia'];
const MAX_CENTAVOS = 9999999999n;
const ID_VALIDO = /^[a-f\d]{24}$/i;

function totalCentavos(habitaciones, noches) {
  return habitaciones.reduce((suma, h) => suma + decimalCents(h.precio_noche), 0n) * BigInt(noches);
}

// Valida los datos del alta y devuelve fechas, noches, habitaciones y abono inicial.
function datosNuevaReservacion(body, ahora) {
  if (!ID_VALIDO.test(body.cliente_id || '')) throw new AppError('Selecciona un cliente válido', 400, 'INVALID_CLIENT');
  const entrada = parseUtcDate(body.fecha_entrada, 'fecha de entrada');
  const salida = parseUtcDate(body.fecha_salida, 'fecha de salida');
  if (entrada < startOfToday(ahora)) throw new AppError('La fecha de entrada no puede ser anterior a hoy', 400, 'CHECK_IN_IN_PAST');
  const noches = daysBetween(entrada, salida);
  if (noches < 1 || noches > 365) throw new AppError('El rango debe ser de 1 a 365 noches', 400, 'INVALID_RANGE');
  const enviadas = Array.isArray(body.habitaciones) ? body.habitaciones : body.habitaciones ? [body.habitaciones] : [];
  const habitaciones = [...new Set(enviadas.map((id) => String(id).toLowerCase()))];
  if (!habitaciones.length || habitaciones.length > 10 || habitaciones.some((id) => !ID_VALIDO.test(id))) {
    throw new AppError('Selecciona entre 1 y 10 habitaciones válidas', 400, 'INVALID_ROOMS');
  }
  let abono = null;
  if (body.iniciar_pago === 'si') {
    const centavos = toCents(body.monto_inicial, 'abono inicial');
    const metodo = String(body.metodo_pago_inicial || '');
    const referencia = String(body.referencia_inicial || '').trim();
    if (centavos <= 0n || centavos > MAX_CENTAVOS || !METODOS_PAGO.includes(metodo) || referencia.length > 50) {
      throw new AppError('Revisa el monto, método y referencia del abono inicial; el monto no puede superar el total', 400, 'INVALID_INITIAL_PAYMENT');
    }
    abono = { centavos, metodo, referencia: referencia || null };
  } else if ([body.monto_inicial, body.metodo_pago_inicial, body.referencia_inicial].some((v) => String(v || '').trim() !== '')) {
    throw new AppError('Activa el abono inicial para enviar sus datos', 400, 'INVALID_INITIAL_PAYMENT');
  }
  return { entrada, salida, noches, habitaciones, abono };
}

// Valida un pago contra la reservación y devuelve el pago y los importes nuevos.
function datosPago(reservacion, body, ahora) {
  const centavos = toCents(body.monto, 'monto');
  const metodo = String(body.metodo_pago || '');
  const referencia = String(body.referencia || '').trim();
  if (centavos <= 0n || centavos > MAX_CENTAVOS || !METODOS_PAGO.includes(metodo) || referencia.length > 50) {
    throw new AppError('Revisa el monto, método y referencia del pago', 400, 'INVALID_PAYMENT');
  }
  if (!ESTADOS_ACTIVOS.includes(reservacion.estado)) throw new AppError('La reservación no acepta pagos en su estado actual', 409, 'INVALID_RESERVATION_STATE');
  const saldo = decimalCents(reservacion.saldo);
  if (centavos > saldo) throw new AppError('El pago excede el saldo pendiente', 400, 'PAYMENT_EXCEEDS_BALANCE');
  return {
    pago: { reservacion_id: reservacion._id, fecha_pago: ahora, monto: fromCents(centavos), metodo_pago: metodo, referencia: referencia || null },
    cambios: { pagado: fromCents(decimalCents(reservacion.pagado) + centavos), saldo: fromCents(saldo - centavos), actualizada_en: ahora }
  };
}

// Calcula los campos que cambian al editar o cancelar. revisarTraslape indica si hay que consultar empalmes.
function cambiosReservacion(actual, body, ahora) {
  if (!ESTADOS.includes(body.estado)) throw new AppError('Estado inválido', 400, 'INVALID_STATE');
  if (!ESTADOS_ACTIVOS.includes(actual.estado)) throw new AppError('La reservación ya terminó o está cancelada', 409, 'RESERVATION_CLOSED');
  const cancelar = body.estado === 'Cancelada';
  const entradaPedida = parseUtcDate(body.fecha_entrada, 'fecha de entrada');
  const salidaPedida = parseUtcDate(body.fecha_salida, 'fecha de salida');
  const entrada = cancelar ? actual.fecha_entrada : entradaPedida;
  const salida = cancelar ? actual.fecha_salida : salidaPedida;
  const fechasCambiaron = entrada.getTime() !== actual.fecha_entrada.getTime() || salida.getTime() !== actual.fecha_salida.getTime();
  if (!cancelar && fechasCambiaron && entrada < startOfToday(ahora)) throw new AppError('La fecha de entrada no puede ser anterior a hoy', 400, 'CHECK_IN_IN_PAST');
  const noches = daysBetween(entrada, salida);
  if (noches < 1 || noches > 365) throw new AppError('El rango debe ser de 1 a 365 noches', 400, 'INVALID_RANGE');
  validateTransition(actual, body.estado, ahora);
  const total = totalCentavos(actual.habitaciones, noches);
  const pagado = decimalCents(actual.pagado);
  if (total > MAX_CENTAVOS) throw new AppError('El total supera el límite monetario permitido', 400, 'TOTAL_TOO_LARGE');
  if (!cancelar) validateEditedTotal(total, pagado);
  // Al cancelar el saldo queda en cero (se calcula antes de convertir: un saldo negativo no es válido).
  const saldo = cancelar ? 0n : total - pagado;
  const cambios = {
    fecha_entrada: entrada, fecha_salida: salida, noches, estado: body.estado,
    total: fromCents(total), saldo: fromCents(saldo), actualizada_en: ahora, reembolsos: actual.reembolsos || []
  };
  if (cancelar) {
    const resultado = calculateCancellation(pagado, actual.fecha_entrada.getTime() - ahora.getTime());
    cambios.cancelacion = {
      fecha_cancelacion: ahora, penalizacion_pct: resultado.penaltyPercent,
      monto_reembolso: fromCents(resultado.refundCents), monto_penalizacion: fromCents(resultado.penaltyCents)
    };
    if (resultado.refundCents > 0n) {
      cambios.reembolsos = [...cambios.reembolsos, { reembolso_id: new ObjectId(), fecha_reembolso: ahora, monto: fromCents(resultado.refundCents) }];
    }
  }
  return { cambios, revisarTraslape: ESTADOS_ACTIVOS.includes(body.estado) && fechasCambiaron };
}

// Vista previa de la penalización sin escribir en la base de datos.
function vistaCancelacion(reservacion, ahora) {
  if (!ESTADOS_ACTIVOS.includes(reservacion.estado)) throw new AppError('La reservación ya terminó o está cancelada', 409, 'RESERVATION_CLOSED');
  const resultado = calculateCancellation(decimalCents(reservacion.pagado), reservacion.fecha_entrada.getTime() - ahora.getTime());
  return { reservation: reservacion, penaltyPercent: resultado.penaltyPercent, refund: fromCents(resultado.refundCents), penalty: fromCents(resultado.penaltyCents) };
}

// Desglose del ticket: base sin IVA, IVA incluido y total por habitación.
function calcularTicket(reservacion, pagos) {
  let base = 0n;
  let iva = 0n;
  const lines = reservacion.habitaciones.map((h) => {
    const tasa = Number.isInteger(h.iva_porcentaje) ? h.iva_porcentaje : IVA_PORCENTAJE;
    const bruto = decimalCents(h.precio_noche) * BigInt(reservacion.noches);
    const importes = splitIncludedTax(bruto, tasa);
    base += importes.baseCents;
    iva += importes.ivaCents;
    return { ...h, iva_porcentaje: tasa, base: fromCents(importes.baseCents), iva: fromCents(importes.ivaCents), total: fromCents(bruto) };
  });
  return { reservation: reservacion, lines, payments: pagos, base: fromCents(base), iva: fromCents(iva), total: fromCents(base + iva) };
}

module.exports = {
  ESTADOS_ACTIVOS, MAX_CENTAVOS, IVA_PORCENTAJE,
  totalCentavos, datosNuevaReservacion, datosPago, cambiosReservacion, vistaCancelacion, calcularTicket
};
