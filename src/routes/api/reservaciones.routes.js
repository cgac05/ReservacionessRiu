const { Router } = require('express');
const asyncRoute = require('../../middleware/async-route');
const { validateBody } = require('../../middleware/validate');
const { validateObjectId } = require('../../middleware/validate-object-id');
const { reservacionesController } = require('../../controllers/api/reservaciones.controller');
const { pagosController } = require('../../controllers/api/pagos.controller');

function reservacionesRoutes(services) {
  const router = Router();
  const controller = reservacionesController(services.reservaciones, services.disponibilidad);
  const pagos = pagosController(services.pagos);
  const edit = validateBody(['fecha_entrada', 'fecha_salida', 'estado']);

  router.param('id', validateObjectId);
  router.param('pagoId', validateObjectId);
  router.get('/disponibilidad', asyncRoute(controller.available));
  router.get('/reservaciones', asyncRoute(controller.list));
  router.post('/reservaciones', validateBody([
    'cliente_id', 'fecha_entrada', 'fecha_salida', 'habitaciones',
    'iniciar_pago', 'monto_inicial', 'metodo_pago_inicial', 'referencia_inicial'
  ]), asyncRoute(controller.create));
  router.get('/reservaciones/:id', asyncRoute(controller.get));
  router.get('/reservaciones/:id/cliente', asyncRoute(controller.getClient));
  router.put('/reservaciones/:id', edit, asyncRoute(controller.update));
  router.delete('/reservaciones/:id', asyncRoute(controller.cancel));
  router.get('/reservaciones/:id/cancelacion', asyncRoute(controller.preview));
  router.get('/reservaciones/:id/pagos', asyncRoute(pagos.list));
  router.get('/reservaciones/:id/pagos/:pagoId', asyncRoute(pagos.get));
  router.post('/reservaciones/:id/pagos', validateBody(['monto', 'metodo_pago', 'referencia']), asyncRoute(pagos.create));

  // compatibilidad con formularios, se retira en R4
  router.post('/reservaciones/:id', edit, asyncRoute(controller.update));
  // compatibilidad con formularios, se retira en R4
  router.post('/reservaciones/:id/cancelar', validateBody([]), asyncRoute(controller.cancel));
  return router;
}

module.exports = { reservacionesRoutes };
