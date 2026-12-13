const express = require('express');
const Reservacion = require('../models/reservacion.model');
const Cliente = require('../models/cliente.model');
const Habitacion = require('../models/habitacion.model');
const Pago = require('../models/pago.model');
const { AppError, responderError } = require('../lib/errors');
const { serializar } = require('../lib/serializar');
const { fromCents } = require('../lib/dinero');
const { parseUtcDate, reservationOverlapFilter } = require('../lib/fechas');
const { reservationFilters } = require('../lib/reservation-filters');
const { isValidPhone, isValidCountryCode, normalizePhone } = require('../lib/telefonos');
const {
  ESTADOS_ACTIVOS, MAX_CENTAVOS, IVA_PORCENTAJE,
  totalCentavos, datosNuevaReservacion, datosPago, cambiosReservacion, vistaCancelacion
} = require('../lib/reservaciones');

const router = express.Router();
const noEncontrada = { error: { code: 'RESERVATION_NOT_FOUND', message: 'No se encontró la reservación' } };

// ¿Alguna de estas habitaciones ya está ocupada por otra reservación activa en ese rango?
function habitacionOcupada(habitacionIds, entrada, salida, excluirId) {
  const filtro = {
    'habitaciones.habitacion_id': { $in: habitacionIds },
    estado: { $in: ESTADOS_ACTIVOS },
    ...reservationOverlapFilter(entrada, salida)
  };
  if (excluirId) filtro._id = { $ne: excluirId };
  return Reservacion.exists(filtro);
}

// Edita o cancela: valida en JS, revisa empalmes si cambian las fechas y guarda con $set.
async function actualizarReservacion(id, body) {
  const actual = await Reservacion.findById(id).lean();
  if (!actual) return null;
  const { cambios, revisarTraslape } = cambiosReservacion(actual, body, new Date());
  if (revisarTraslape) {
    const ids = actual.habitaciones.map((h) => h.habitacion_id);
    if (await habitacionOcupada(ids, cambios.fecha_entrada, cambios.fecha_salida, actual._id)) {
      throw new AppError('Una habitación ya está reservada en esas fechas', 409, 'ROOM_UNAVAILABLE');
    }
  }
  return Reservacion.findByIdAndUpdate(id, { $set: cambios }, { new: true, runValidators: true }).lean();
}

// GET /api/disponibilidad: lista las habitaciones libres entre ?desde= y ?hasta=, con filtro opcional ?tipo_id=.
router.get('/disponibilidad', async (req, res) => {
  try {
    const desde = parseUtcDate(req.query.desde, 'fecha de entrada');
    const hasta = parseUtcDate(req.query.hasta, 'fecha de salida');
    if (hasta <= desde) throw new AppError('La salida debe ser posterior a la entrada', 400, 'INVALID_RANGE');
    if (req.query.tipo_id && !/^[a-f\d]{24}$/i.test(req.query.tipo_id)) throw new AppError('Tipo de habitación inválido', 400, 'INVALID_ROOM_TYPE');

    const reservaciones = await Reservacion.find({ estado: { $in: ESTADOS_ACTIVOS }, ...reservationOverlapFilter(desde, hasta) })
      .select('habitaciones.habitacion_id')
      .lean();
    const ocupadas = reservaciones.flatMap((r) => r.habitaciones.map((h) => h.habitacion_id));

    const filtro = { _id: { $nin: ocupadas }, estado: 'Disponible' };
    if (req.query.tipo_id) filtro['tipo.tipo_id'] = req.query.tipo_id;
    const habitaciones = await Habitacion.find(filtro).sort({ numero: 1 }).lean();
    res.status(200).json(serializar(habitaciones));
  } catch (e) {
    responderError(res, e, 'Error al consultar disponibilidad');
  }
});

// GET /api/reservaciones: lista paginada; filtra por fechas, tipo, id, estado y saldo pendiente.
router.get('/reservaciones', async (req, res) => {
  try {
    const filtros = reservationFilters(req.query);
    const filtro = {};
    if (filtros.desde) filtro.fecha_entrada = { $gte: filtros.desde };
    if (filtros.hasta) filtro.fecha_salida = { $lte: filtros.hasta };
    if (filtros.tipo) filtro['habitaciones.tipo_nombre'] = filtros.tipo;
    if (filtros.id) filtro._id = filtros.id;
    if (filtros.estados.length) filtro.estado = { $in: filtros.estados };
    if (filtros.conSaldo) filtro.saldo = { $gt: fromCents(0n) };

    const total = await Reservacion.countDocuments(filtro);
    const reservaciones = await Reservacion.find(filtro)
      .sort({ fecha_entrada: -1 })
      .skip((filtros.pagina - 1) * filtros.porPagina)
      .limit(filtros.porPagina)
      .lean();

    const rows = reservaciones.map((r) => ({
      _id: r._id,
      cliente: `${r.cliente.nombre} ${r.cliente.apellido}`,
      entrada: r.fecha_entrada.toISOString().slice(0, 10),
      salida: r.fecha_salida.toISOString().slice(0, 10),
      noches: r.noches,
      habitaciones: r.habitaciones.map((h) => h.numero),
      tipos: [...new Set(r.habitaciones.map((h) => h.tipo_nombre))],
      estado: r.estado,
      total: r.total,
      pagado: r.pagado,
      saldo: r.saldo
    }));
    res.status(200).json(serializar({ rows, total, pagina: filtros.pagina, paginas: Math.max(1, Math.ceil(total / filtros.porPagina)) }));
  } catch (e) {
    responderError(res, e, 'Error al obtener reservaciones');
  }
});

// POST /api/reservaciones: crea una reservación (revisa que las habitaciones estén libres) con abono inicial opcional.
router.post('/reservaciones', async (req, res) => {
  try {
    const ahora = new Date();
    const { entrada, salida, noches, habitaciones: habitacionIds, abono } = datosNuevaReservacion(req.body, ahora);

    const cliente = await Cliente.findById(req.body.cliente_id).lean();
    if (!cliente) throw new AppError('No se encontró el cliente', 404, 'CLIENT_NOT_FOUND');

    // Habitaciones disponibles con su tipo poblado para tomar la tarifa vigente.
    const encontradas = await Habitacion.find({ _id: { $in: habitacionIds }, estado: 'Disponible' })
      .populate('tipo.tipo_id', 'precio_por_noche activo')
      .lean();
    const habitaciones = encontradas.filter((h) => h.tipo.tipo_id && h.tipo.tipo_id.activo);
    if (habitaciones.length !== habitacionIds.length) {
      throw new AppError('Una o más habitaciones no están disponibles en el catálogo', 409, 'ROOM_NOT_FOUND');
    }
    if (await habitacionOcupada(habitacionIds, entrada, salida)) {
      throw new AppError('Una habitación ya está reservada en esas fechas', 409, 'ROOM_UNAVAILABLE');
    }

    // La reservación guarda una copia de la tarifa para conservar el precio histórico.
    const copias = habitaciones.map((h) => ({
      habitacion_id: h._id, numero: h.numero, tipo_nombre: h.tipo.nombre,
      precio_noche: h.tipo.tipo_id.precio_por_noche, iva_porcentaje: IVA_PORCENTAJE
    }));
    const total = totalCentavos(copias, noches);
    if (total > MAX_CENTAVOS) throw new AppError('El total supera el límite monetario permitido', 400, 'TOTAL_TOO_LARGE');
    const pagado = abono ? abono.centavos : 0n;
    if (pagado > total) {
      throw new AppError('Revisa el monto, método y referencia del abono inicial; el monto no puede superar el total', 400, 'INVALID_INITIAL_PAYMENT');
    }

    const telefono = normalizePhone(cliente.telefono);
    const nuevaReservacion = new Reservacion({
      cliente: {
        cliente_id: cliente._id, nombre: cliente.nombre, apellido: cliente.apellido, email: cliente.email,
        codigo_pais: isValidCountryCode(cliente.codigo_pais) ? String(cliente.codigo_pais) : null,
        telefono: isValidPhone(telefono) ? telefono : null
      },
      fecha_reservacion: ahora, fecha_entrada: entrada, fecha_salida: salida, noches,
      estado: abono ? 'Confirmada' : 'Pendiente',
      habitaciones: copias, reembolsos: [], cancelacion: null,
      total: fromCents(total), pagado: fromCents(pagado), saldo: fromCents(total - pagado),
      creada_en: ahora, actualizada_en: null
    });
    const reservacionGuardada = await nuevaReservacion.save();

    if (abono) {
      const nuevoPago = new Pago({
        reservacion_id: reservacionGuardada._id, fecha_pago: ahora, monto: fromCents(abono.centavos),
        metodo_pago: abono.metodo, referencia: abono.referencia
      });
      await nuevoPago.save();
    }
    res.status(201).location(`/api/reservaciones/${reservacionGuardada._id}`).json(serializar(reservacionGuardada.toObject()));
  } catch (e) {
    responderError(res, e, 'Error al crear la reservación');
  }
});

// GET /api/reservaciones/:id: obtiene una reservación con cliente, habitaciones y pagos (populate).
router.get('/reservaciones/:id', async (req, res) => {
  try {
    const reservacion = await Reservacion.findById(req.params.id)
      .populate('cliente.cliente_id', 'nombre apellido email telefono codigo_pais')
      .populate('habitaciones.habitacion_id', 'numero piso estado')
      .populate({ path: 'pagos', options: { sort: { fecha_pago: 1 } } })
      .lean();
    if (!reservacion) {
      return res.status(404).json(noEncontrada);
    }
    res.status(200).json(serializar(reservacion));
  } catch (e) {
    responderError(res, e, 'Error al obtener la reservación');
  }
});

// GET /api/reservaciones/:id/cliente: devuelve la copia de los datos del huésped guardada en la reservación.
router.get('/reservaciones/:id/cliente', async (req, res) => {
  try {
    const reservacion = await Reservacion.findById(req.params.id).select('cliente').lean();
    if (!reservacion) {
      return res.status(404).json(noEncontrada);
    }
    res.status(200).json(serializar(reservacion.cliente));
  } catch (e) {
    responderError(res, e, 'Error al obtener el cliente de la reservación');
  }
});

// PUT /api/reservaciones/:id: cambia fechas y estado; recalcula noches, total y saldo.
router.put('/reservaciones/:id', async (req, res) => {
  try {
    const { fecha_entrada, fecha_salida, estado } = req.body;
    const reservacionActualizada = await actualizarReservacion(req.params.id, { fecha_entrada, fecha_salida, estado });
    if (!reservacionActualizada) {
      return res.status(404).json(noEncontrada);
    }
    res.status(200).json(serializar(reservacionActualizada));
  } catch (e) {
    responderError(res, e, 'Error al actualizar la reservación');
  }
});

// DELETE /api/reservaciones/:id: cancela la reservación (borrado lógico): cambia su estado a Cancelada y calcula la penalización.
router.delete('/reservaciones/:id', async (req, res) => {
  try {
    const actual = await Reservacion.findById(req.params.id).select('fecha_entrada fecha_salida').lean();
    if (!actual) {
      return res.status(404).json(noEncontrada);
    }
    const reservacionCancelada = await actualizarReservacion(req.params.id, {
      fecha_entrada: actual.fecha_entrada.toISOString().slice(0, 10),
      fecha_salida: actual.fecha_salida.toISOString().slice(0, 10),
      estado: 'Cancelada'
    });
    if (!reservacionCancelada) {
      return res.status(404).json(noEncontrada);
    }
    res.status(200).json(serializar(reservacionCancelada));
  } catch (e) {
    responderError(res, e, 'Error al cancelar la reservación');
  }
});

// GET /api/reservaciones/:id/cancelacion: calcula la penalización y el reembolso sin guardar nada.
router.get('/reservaciones/:id/cancelacion', async (req, res) => {
  try {
    const reservacion = await Reservacion.findById(req.params.id).lean();
    if (!reservacion) {
      return res.status(404).json(noEncontrada);
    }
    res.status(200).json(serializar(vistaCancelacion(reservacion, new Date())));
  } catch (e) {
    responderError(res, e, 'Error al calcular la cancelación');
  }
});

// GET /api/reservaciones/:id/pagos: lista los pagos de la reservación por fecha.
router.get('/reservaciones/:id/pagos', async (req, res) => {
  try {
    if (!(await Reservacion.exists({ _id: req.params.id }))) {
      return res.status(404).json(noEncontrada);
    }
    const pagos = await Pago.find({ reservacion_id: req.params.id }).sort({ fecha_pago: 1 }).lean();
    res.status(200).json(serializar(pagos));
  } catch (e) {
    responderError(res, e, 'Error al obtener los pagos');
  }
});

// GET /api/reservaciones/:id/pagos/:pagoId: obtiene un pago de la reservación.
router.get('/reservaciones/:id/pagos/:pagoId', async (req, res) => {
  try {
    const pago = await Pago.findOne({ _id: req.params.pagoId, reservacion_id: req.params.id }).lean();
    if (!pago) {
      return res.status(404).json({ error: { code: 'PAYMENT_NOT_FOUND', message: 'No se encontró el pago' } });
    }
    res.status(200).json(serializar(pago));
  } catch (e) {
    responderError(res, e, 'Error al obtener el pago');
  }
});

// POST /api/reservaciones/:id/pagos: registra un pago (no puede exceder el saldo) y actualiza pagado y saldo.
router.post('/reservaciones/:id/pagos', async (req, res) => {
  try {
    const reservacion = await Reservacion.findById(req.params.id).lean();
    if (!reservacion) {
      return res.status(404).json(noEncontrada);
    }
    const { pago, cambios } = datosPago(reservacion, req.body, new Date());
    const nuevoPago = new Pago(pago);
    const pagoGuardado = await nuevoPago.save();
    await Reservacion.findByIdAndUpdate(req.params.id, { $set: cambios }, { runValidators: true });
    res.status(201).location(`/api/reservaciones/${req.params.id}/pagos/${pagoGuardado._id}`).json(serializar(pagoGuardado.toObject()));
  } catch (e) {
    responderError(res, e, 'Error al registrar el pago');
  }
});

module.exports = router;
