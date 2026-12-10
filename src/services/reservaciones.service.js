const { ObjectId } = require('mongoose').Types;
const { AppError } = require('../lib/errors');
const { parseUtcDate, daysBetween, startOfToday } = require('../lib/fechas');
const { toCents, fromCents, decimalCents } = require('../lib/dinero');
const { withLocks } = require('../lib/mutex');
const { calculateCancellation } = require('../lib/cancelacion');
const { validateTransition, validateEditedTotal } = require('../lib/estados-reservacion');
const { IVA_PORCENTAJE, splitIncludedTax } = require('../lib/impuestos');
const { normalizePhone, isValidPhone, isValidCountryCode } = require('../lib/telefonos');

const ACTIVE_STATES = new Set(['Pendiente', 'Confirmada']);
const VALID_STATES = new Set(['Pendiente', 'Confirmada', 'Cancelada', 'Finalizada']);
const MAX_CENTS = 9999999999n;
const PAYMENT_METHODS = new Set(['Efectivo', 'Tarjeta', 'Transferencia']);

function validId(id) {
  if (!/^[a-f\d]{24}$/i.test(id)) throw new AppError('Identificador de reservación inválido', 400, 'INVALID_ID');
}

function roomKeys(reservation) { return reservation.habitaciones.map((room) => room.habitacion_id.toString()); }
/**
 * Calcula el total de la estancia a partir de las tarifas guardadas.
 * @param {Object[]} rooms Habitaciones con precio_noche.
 * @param {number} nights Número entero de noches.
 * @returns {bigint} Total en centavos.
 * @throws {AppError} Si una tarifa tiene un formato monetario inválido.
 */
function reservationTotalCents(rooms, nights) { return rooms.reduce((sum, room) => sum + decimalCents(room.precio_noche), 0n) * BigInt(nights); }

/**
 * Construye las operaciones de estancia, edición, consulta y cancelación.
 * @param {Object} dependencies Repositorios y reloj de la aplicación.
 * @param {Object} dependencies.repository Repositorio de reservaciones.
 * @param {Object} dependencies.clientsRepository Repositorio de clientes.
 * @param {Object} dependencies.paymentsRepository Repositorio de pagos.
 * @param {Function} [dependencies.now] Función que devuelve la fecha actual.
 * @returns {Object} Operaciones asíncronas de reservación.
 * @throws {AppError} Las operaciones rechazan datos inválidos, recursos ausentes o conflictos de negocio.
 */
function createReservacionesService({ repository, clientsRepository, paymentsRepository, now = () => new Date() }) {
  /**
   * Comprueba la disponibilidad y guarda la estancia y su abono inicial opcional.
   * @param {Object} input Huésped, fechas, habitaciones y datos del abono.
   * @returns {Promise<*>} Reservación creada.
   * @throws {AppError} Datos inválidos, huésped inexistente o conflicto de disponibilidad.
   */
  async function create(input) {
    if (!/^[a-f\d]{24}$/i.test(input.cliente_id || '')) throw new AppError('Selecciona un cliente válido', 400, 'INVALID_CLIENT');
    const start = parseUtcDate(input.fecha_entrada, 'fecha de entrada');
    const end = parseUtcDate(input.fecha_salida, 'fecha de salida');
    if (start < startOfToday(now())) throw new AppError('La fecha de entrada no puede ser anterior a hoy', 400, 'CHECK_IN_IN_PAST');
    const nights = daysBetween(start, end);
    if (nights < 1 || nights > 365) throw new AppError('El rango debe ser de 1 a 365 noches', 400, 'INVALID_RANGE');
    const submittedRooms = input.habitaciones;
    const rawRoomIds = Array.isArray(submittedRooms) ? submittedRooms : submittedRooms ? [submittedRooms] : [];
    const roomIds = [...new Set(rawRoomIds.map((id) => String(id).toLowerCase()))];
    if (!roomIds.length || roomIds.length > 10 || roomIds.some((id) => !/^[a-f\d]{24}$/i.test(id))) throw new AppError('Selecciona entre 1 y 10 habitaciones válidas', 400, 'INVALID_ROOMS');

    return withLocks([...roomIds, `cliente:${input.cliente_id.toLowerCase()}`], async () => {
      const client = await clientsRepository.findById(new ObjectId(input.cliente_id));
      if (!client) throw new AppError('No se encontró el cliente', 404, 'CLIENT_NOT_FOUND');
      const rooms = await repository.findRoomsForReservation(roomIds.map((id) => new ObjectId(id)));
      if (rooms.length !== roomIds.length) throw new AppError('Una o más habitaciones no están disponibles en el catálogo', 409, 'ROOM_NOT_FOUND');
      const conflicts = await repository.findOverlappingRoomIds(start, end);
      if (rooms.some((room) => conflicts.some((id) => id.equals(room._id)))) throw new AppError('Una habitación ya está reservada en esas fechas', 409, 'ROOM_UNAVAILABLE');

      const snapshots = rooms.map((room) => ({ habitacion_id: room._id, numero: room.numero, tipo_nombre: room.tipo.nombre, precio_noche: room._tipo.precio_por_noche, iva_porcentaje: IVA_PORCENTAJE }));
      const totalCents = reservationTotalCents(snapshots, nights);
      if (totalCents > MAX_CENTS) throw new AppError('El total supera el límite monetario permitido', 400, 'TOTAL_TOO_LARGE');
      const createdAt = now();
      let paidCents = 0n;
      let status = 'Pendiente';
      const initialPaymentFields = [input.monto_inicial, input.metodo_pago_inicial, input.referencia_inicial];
      if (input.iniciar_pago === 'si') {
        paidCents = toCents(input.monto_inicial, 'abono inicial');
        const method = String(input.metodo_pago_inicial || '');
        const reference = String(input.referencia_inicial || '').trim();
        if (paidCents <= 0n || paidCents > MAX_CENTS || paidCents > totalCents || !PAYMENT_METHODS.has(method) || reference.length > 50) {
          throw new AppError('Revisa el monto, método y referencia del abono inicial; el monto no puede superar el total', 400, 'INVALID_INITIAL_PAYMENT');
        }
        status = 'Confirmada';
      } else if (initialPaymentFields.some((value) => String(value || '').trim() !== '')) {
        throw new AppError('Activa el abono inicial para enviar sus datos', 400, 'INVALID_INITIAL_PAYMENT');
      }

      const telefono = normalizePhone(client.telefono);
      const reservation = {
        cliente: {
          cliente_id: client._id, nombre: client.nombre, apellido: client.apellido, email: client.email,
          codigo_pais: isValidCountryCode(client.codigo_pais) ? String(client.codigo_pais) : null,
          telefono: isValidPhone(telefono) ? telefono : null
        },
        fecha_reservacion: createdAt, fecha_entrada: start, fecha_salida: end, noches: nights, estado: status,
        habitaciones: snapshots, reembolsos: [], cancelacion: null,
        total: fromCents(totalCents), pagado: fromCents(paidCents), saldo: fromCents(totalCents - paidCents), creada_en: createdAt, actualizada_en: null
      };
      const result = await repository.insert(reservation);
      reservation._id = result.insertedId;
      if (paidCents > 0n) {
        const payment = { _id: new ObjectId(), reservacion_id: result.insertedId, fecha_pago: createdAt, monto: fromCents(paidCents), metodo_pago: input.metodo_pago_inicial, referencia: String(input.referencia_inicial || '').trim() || null };
        try { await paymentsRepository.insert(payment); }
        catch (error) { await repository.deleteById(result.insertedId); throw error; }
      }
      return reservation;
    });
  }

  /**
   * Recupera la reservación para editarla.
   * @param {string} id Identificador de la reservación.
   * @returns {Promise<*>} Reservación encontrada.
   * @throws {AppError} Identificador inválido o reservación inexistente.
   */
  async function getForEdit(id) {
    validId(id);
    const reservation = await repository.findForEdit(id);
    if (!reservation) throw new AppError('No se encontró la reservación', 404, 'RESERVATION_NOT_FOUND');
    return reservation;
  }

  /**
   * Construye el ticket con base, IVA y pagos.
   * @param {string} id Identificador de la reservación.
   * @returns {Promise<*>} Reservación y desglose del ticket.
   * @throws {AppError} Identificador inválido o reservación inexistente.
   */
  async function getTicket(id) {
    const reservation = await getForEdit(id);
    let baseCents = 0n;
    let ivaCents = 0n;
    const lines = reservation.habitaciones.map((room) => {
      const rate = Number.isInteger(room.iva_porcentaje) ? room.iva_porcentaje : IVA_PORCENTAJE;
      const grossCents = decimalCents(room.precio_noche) * BigInt(reservation.noches);
      const amounts = splitIncludedTax(grossCents, rate);
      baseCents += amounts.baseCents;
      ivaCents += amounts.ivaCents;
      return { ...room, iva_porcentaje: rate, base: fromCents(amounts.baseCents), iva: fromCents(amounts.ivaCents), total: fromCents(grossCents) };
    });
    const payments = await paymentsRepository.byReservation(reservation._id);
    return { reservation, lines, payments, base: fromCents(baseCents), iva: fromCents(ivaCents), total: fromCents(baseCents + ivaCents) };
  }

  /**
   * Actualiza fechas y estado conservando las tarifas históricas.
   * @param {string} id Identificador de la reservación.
   * @param {Object} input Fechas y estado solicitados.
   * @returns {Promise<*>} Reservación actualizada.
   * @throws {AppError} Rango inválido, transición prohibida, conflicto de disponibilidad o cambio concurrente.
   */
  async function update(id, input) {
    validId(id);
    if (!VALID_STATES.has(input.estado)) throw new AppError('Estado inválido', 400, 'INVALID_STATE');
    const initial = await getForEdit(id);
    if (!ACTIVE_STATES.has(initial.estado)) throw new AppError('La reservación ya terminó o está cancelada', 409, 'RESERVATION_CLOSED');
    return withLocks(roomKeys(initial), async () => {
      const current = await getForEdit(id);
      if (!ACTIVE_STATES.has(current.estado)) throw new AppError('La reservación ya terminó o está cancelada', 409, 'RESERVATION_CLOSED');
      const requestedStart = parseUtcDate(input.fecha_entrada, 'fecha de entrada');
      const requestedEnd = parseUtcDate(input.fecha_salida, 'fecha de salida');
      const start = input.estado === 'Cancelada' ? current.fecha_entrada : requestedStart;
      const end = input.estado === 'Cancelada' ? current.fecha_salida : requestedEnd;
      const datesChanged = start.getTime() !== current.fecha_entrada.getTime() || end.getTime() !== current.fecha_salida.getTime();
      if (input.estado !== 'Cancelada' && datesChanged && start < startOfToday(now())) throw new AppError('La fecha de entrada no puede ser anterior a hoy', 400, 'CHECK_IN_IN_PAST');
      const nights = daysBetween(start, end);
      if (nights < 1 || nights > 365) throw new AppError('El rango debe ser de 1 a 365 noches', 400, 'INVALID_RANGE');
      const currentTime = now();
      validateTransition(current, input.estado, currentTime);
      if (ACTIVE_STATES.has(input.estado) && datesChanged) {
        const conflicts = await repository.findOverlappingRoomIds(start, end, id);
        if (current.habitaciones.some((room) => conflicts.some((conflictId) => conflictId.equals(room.habitacion_id)))) throw new AppError('Una habitación ya está reservada en esas fechas', 409, 'ROOM_UNAVAILABLE');
      }
      const totalCents = reservationTotalCents(current.habitaciones, nights);
      const paidCents = decimalCents(current.pagado);
      if (totalCents > MAX_CENTS) throw new AppError('El total supera el límite monetario permitido', 400, 'TOTAL_TOO_LARGE');
      if (input.estado !== 'Cancelada') validateEditedTotal(totalCents, paidCents);
      let cancellation = null;
      let refunds = current.reembolsos || [];
      let balanceCents = totalCents - paidCents;
      if (input.estado === 'Cancelada' && current.estado !== 'Cancelada') {
        const result = calculateCancellation(paidCents, current.fecha_entrada.getTime() - currentTime.getTime());
        cancellation = { fecha_cancelacion: currentTime, penalizacion_pct: result.penaltyPercent, monto_reembolso: fromCents(result.refundCents), monto_penalizacion: fromCents(result.penaltyCents) };
        if (result.refundCents > 0n) refunds = [...refunds, { reembolso_id: new ObjectId(), fecha_reembolso: currentTime, monto: fromCents(result.refundCents) }];
        balanceCents = 0n;
      }
      const updateFields = { fecha_entrada: start, fecha_salida: end, noches: nights, estado: input.estado, total: fromCents(totalCents), saldo: fromCents(balanceCents), actualizada_en: currentTime, reembolsos: refunds };
      if (cancellation) updateFields.cancelacion = cancellation;
      const saved = await repository.updateReservation(id, { estado: current.estado, fecha_entrada: current.fecha_entrada, fecha_salida: current.fecha_salida, pagado: current.pagado }, updateFields);
      if (!saved.modifiedCount) throw new AppError('La reservación cambió en paralelo; vuelve a cargarla', 409, 'RESERVATION_CHANGED');
      return { ...current, ...updateFields };
    });
  }

  /**
   * Cancela la reservación con las reglas de penalización.
   * @param {string} id Identificador de la reservación.
   * @returns {Promise<*>} Reservación cancelada con importes de penalización y reembolso.
   * @throws {AppError} Reservación inexistente, cerrada o modificada en paralelo.
   */
  async function cancel(id) {
    const reservation = await getForEdit(id);
    return update(id, { fecha_entrada: reservation.fecha_entrada.toISOString().slice(0, 10), fecha_salida: reservation.fecha_salida.toISOString().slice(0, 10), estado: 'Cancelada' });
  }

  /**
   * Calcula la penalización actual sin escribir en Atlas.
   * @param {string} id Identificador de la reservación.
   * @returns {Promise<*>} Vista previa de penalización y reembolso.
   * @throws {AppError} Reservación inexistente o cerrada.
   */
  async function previewCancellation(id) {
    const reservation = await getForEdit(id);
    if (!ACTIVE_STATES.has(reservation.estado)) throw new AppError('La reservación ya terminó o está cancelada', 409, 'RESERVATION_CLOSED');
    const result = calculateCancellation(decimalCents(reservation.pagado), reservation.fecha_entrada.getTime() - now().getTime());
    return { reservation, penaltyPercent: result.penaltyPercent, refund: fromCents(result.refundCents), penalty: fromCents(result.penaltyCents) };
  }

  return {
    create, getForEdit, getTicket, update, cancel, previewCancellation,
    list: (filters) => repository.list(filters),
    /**
     * Consulta la reservación con relaciones pobladas.
     * @param {string} id Identificador de la reservación.
     * @returns {Promise<*>} Detalle de la reservación.
     * @throws {AppError} Identificador inválido o reservación inexistente.
     */
    async getDetail(id) {
      validId(id);
      const reservation = await repository.findDetail(id);
      if (!reservation) throw new AppError('No se encontró la reservación', 404, 'RESERVATION_NOT_FOUND');
      return reservation;
    },
    /**
     * Consulta los datos históricos del cliente en la reservación.
     * @param {string} id Identificador de la reservación.
     * @returns {Promise<*>} Copia de los datos del huésped.
     * @throws {AppError} Identificador inválido o reservación inexistente.
     */
    async clientFor(id) {
      validId(id);
      const result = await repository.findClientByReservation(id);
      if (!result) throw new AppError('No se encontró la reservación', 404, 'RESERVATION_NOT_FOUND');
      return result.cliente;
    }
  };
}

module.exports = { createReservacionesService, reservationTotalCents };
