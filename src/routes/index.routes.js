const express = require('express');
const asyncRoute = require('../middleware/async-route');
const { pagesController } = require('../controllers/pages.controller');
const { apiController } = require('../controllers/api.controller');
const { validateBody } = require('../middleware/validate');
const { authController } = require('../controllers/auth.controller');

function createRoutes(services) {
  const router = express.Router();
  const pages = pagesController(services);
  const api = apiController(services);
  const auth = authController();
  router.post('/auth/logout', auth.logout);
  router.get('/', asyncRoute(pages.home));
  router.get('/reservaciones', asyncRoute(pages.reservations));
  router.get('/reservaciones/nueva', asyncRoute(pages.newReservation));
  router.get('/reservaciones/:id/ticket', asyncRoute(pages.ticket));
  router.get('/habitaciones', asyncRoute(pages.rooms));
  router.get('/clientes', asyncRoute(pages.clients));
  router.get('/reservaciones/:id/pagos/nuevo', asyncRoute(pages.payment));
  router.get('/reservaciones/:id/editar', asyncRoute(pages.editReservation));
  router.get('/reservaciones/:id/cancelar', asyncRoute(pages.cancelReservation));
  router.get('/api/disponibilidad', asyncRoute(api.available));
  router.get('/api/clientes/buscar', asyncRoute(api.findClientByPhone));
  router.get('/api/reservaciones/:id/cliente', asyncRoute(api.reservationClient));
  router.post('/api/tipos-habitacion', validateBody(['nombre', 'descripcion', 'capacidad', 'precio_por_noche']), asyncRoute(api.createType));
  router.post('/api/habitaciones', validateBody(['numero', 'piso', 'tipo_id']), asyncRoute(api.createRoom));
  router.post('/api/clientes', validateBody(['nombre', 'apellido', 'email', 'telefono', 'codigo_pais']), asyncRoute(api.createClient));
  router.post('/api/reservaciones', validateBody(['cliente_id', 'fecha_entrada', 'fecha_salida', 'habitaciones', 'iniciar_pago', 'monto_inicial', 'metodo_pago_inicial', 'referencia_inicial']), asyncRoute(api.createReservation));
  router.post('/api/reservaciones/:id/pagos', validateBody(['monto', 'metodo_pago', 'referencia']), asyncRoute(api.registerPayment));
  router.post('/api/reservaciones/:id', validateBody(['fecha_entrada', 'fecha_salida', 'estado']), asyncRoute(api.updateReservation));
  router.post('/api/reservaciones/:id/cancelar', validateBody([]), asyncRoute(api.cancelReservation));
  return router;
}

module.exports = { createRoutes };
