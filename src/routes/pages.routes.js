const express = require('express');
const Reservacion = require('../models/reservacion.model');
const TipoHabitacion = require('../models/tipo-habitacion.model');
const Pago = require('../models/pago.model');
const { AppError } = require('../lib/errors');
const { dateInputToday } = require('../lib/fechas');
const { allowedStates, reservationFilters } = require('../lib/reservation-filters');
const { formatPhone } = require('../lib/telefonos');
const { vistaCancelacion, calcularTicket } = require('../lib/reservaciones');

const router = express.Router();

// Las pantallas renderizan EJS; los errores pasan a error-handler, que muestra la página de error.
async function buscarReservacion(id) {
  const reservacion = await Reservacion.findById(id).lean();
  if (!reservacion) throw new AppError('No se encontró la reservación', 404, 'RESERVATION_NOT_FOUND');
  return reservacion;
}

function tiposActivos() {
  return TipoHabitacion.find({ activo: true }).sort({ nombre: 1 }).lean();
}

// GET /: redirige al listado de reservaciones.
router.get('/', (req, res) => {
  res.redirect('/inicio');
});
router.get('/inicio', (req, res) => res.render('layouts/main', { title: 'Inicio', page: '../pages/inicio' }));

// GET /reservaciones: pantalla del listado de reservaciones con sus filtros.
router.get('/reservaciones', async (req, res, next) => {
  try {
    const filtros = reservationFilters(req.query);
    const types = await tiposActivos();
    res.render('layouts/main', {
      title: 'Reservaciones', page: '../pages/reservaciones', pagina: filtros.pagina,
      types, query: req.query, selectedStates: filtros.estados, allowedStates
    });
  } catch (e) {
    next(e);
  }
});

// GET /reservaciones/nueva: pantalla para registrar una reservación.
router.get('/reservaciones/nueva', async (req, res, next) => {
  try {
    const types = await tiposActivos();
    res.render('layouts/main', { title: 'Nueva reservación', page: '../pages/nueva-reserva', types, today: dateInputToday() });
  } catch (e) {
    next(e);
  }
});

// GET /reservaciones/:id/ticket: ticket con el desglose de IVA y los pagos.
router.get('/reservaciones/:id/ticket', async (req, res, next) => {
  try {
    const reservacion = await buscarReservacion(req.params.id);
    const pagos = await Pago.find({ reservacion_id: reservacion._id }).sort({ fecha_pago: 1 }).lean();
    res.render('layouts/main', { title: 'Ticket de reservación', page: '../pages/ticket', ...calcularTicket(reservacion, pagos), formatPhone });
  } catch (e) {
    next(e);
  }
});

// GET /habitaciones: pantalla de tipos de habitación e inventario.
router.get('/habitaciones', (req, res) => {
  res.render('layouts/main', { title: 'Habitaciones', page: '../pages/habitaciones' });
});

// GET /clientes: pantalla de clientes.
router.get('/clientes', (req, res) => {
  res.render('layouts/main', { title: 'Clientes', page: '../pages/clientes', query: req.query });
});

// GET /reservaciones/:id/pagos/nuevo: pantalla para registrar un pago.
router.get('/reservaciones/:id/pagos/nuevo', async (req, res, next) => {
  try {
    const reservation = await buscarReservacion(req.params.id);
    reservation.pagos = await Pago.find({ reservacion_id: reservation._id }).sort({ fecha_pago: 1 }).lean();
    res.render('layouts/main', { title: 'Registrar pago', page: '../pages/pago', reservation });
  } catch (e) {
    next(e);
  }
});

// GET /reservaciones/:id/editar: pantalla para cambiar fechas y estado.
router.get('/reservaciones/:id/editar', async (req, res, next) => {
  try {
    const reservation = await buscarReservacion(req.params.id);
    res.render('layouts/main', { title: 'Editar reservación', page: '../pages/editar-reserva', reservation });
  } catch (e) {
    next(e);
  }
});

// GET /reservaciones/:id/cancelar: pantalla de confirmación con la penalización y el reembolso.
router.get('/reservaciones/:id/cancelar', async (req, res, next) => {
  try {
    const reservacion = await buscarReservacion(req.params.id);
    res.render('layouts/main', { title: 'Confirmar cancelación', page: '../pages/cancelar-reserva', ...vistaCancelacion(reservacion, new Date()) });
  } catch (e) {
    next(e);
  }
});

module.exports = router;
