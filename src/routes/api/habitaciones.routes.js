const { Router } = require('express');
const asyncRoute = require('../../middleware/async-route');
const { validateBody } = require('../../middleware/validate');
const { validateObjectId } = require('../../middleware/validate-object-id');
const { habitacionesController } = require('../../controllers/api/habitaciones.controller');

function habitacionesRoutes(service) {
  const router = Router();
  const controller = habitacionesController(service);
  const fields = ['numero', 'piso', 'tipo_id'];

  router.param('id', validateObjectId);
  router.get('/', asyncRoute(controller.list));
  router.get('/:id', asyncRoute(controller.get));
  router.post('/', validateBody(fields), asyncRoute(controller.create));
  router.put('/:id', validateBody([...fields, 'estado']), asyncRoute(controller.update));
  router.delete('/:id', asyncRoute(controller.remove));
  return router;
}

module.exports = { habitacionesRoutes };
