const { Router } = require('express');
const asyncRoute = require('../../middleware/async-route');
const { validateBody } = require('../../middleware/validate');
const { validateObjectId } = require('../../middleware/validate-object-id');
const { clientesController } = require('../../controllers/api/clientes.controller');

function clientesRoutes(service) {
  const router = Router();
  const controller = clientesController(service);
  const contact = validateBody(['nombre', 'apellido', 'email', 'telefono', 'codigo_pais']);

  router.param('id', validateObjectId);
  router.get('/', asyncRoute(controller.list));
  router.get('/buscar', asyncRoute(controller.search));
  router.get('/:id', asyncRoute(controller.get));
  router.post('/', contact, asyncRoute(controller.create));
  router.put('/:id', contact, asyncRoute(controller.update));
  router.delete('/:id', asyncRoute(controller.remove));
  return router;
}

module.exports = { clientesRoutes };
