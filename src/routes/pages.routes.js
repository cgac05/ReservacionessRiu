const { Router } = require('express');
const asyncRoute = require('../middleware/async-route');
const { pagesController } = require('../controllers/pages.controller');
const { authController } = require('../controllers/auth.controller');

function pagesRoutes(services) {
  const router = Router();
  const pages = pagesController(services);
  router.post('/auth/logout', authController().logout);
  router.get('/', asyncRoute(pages.home));
  router.get('/reservaciones', asyncRoute(pages.reservations));
  router.get('/reservaciones/nueva', asyncRoute(pages.newReservation));
  router.get('/reservaciones/:id/ticket', asyncRoute(pages.ticket));
  router.get('/habitaciones', asyncRoute(pages.rooms));
  router.get('/clientes', asyncRoute(pages.clients));
  router.get('/reservaciones/:id/pagos/nuevo', asyncRoute(pages.payment));
  router.get('/reservaciones/:id/editar', asyncRoute(pages.editReservation));
  router.get('/reservaciones/:id/cancelar', asyncRoute(pages.cancelReservation));
  return router;
}

module.exports = { pagesRoutes };
