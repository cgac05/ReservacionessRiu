const { Router } = require('express');
const asyncRoute = require('../../middleware/async-route');
const { validateBody } = require('../../middleware/validate');
const { validateObjectId } = require('../../middleware/validate-object-id');
const { tiposHabitacionController } = require('../../controllers/api/tipos-habitacion.controller');

function tiposHabitacionRoutes(service) {
  const router = Router();
  const controller = tiposHabitacionController(service);
  const fields = ['nombre', 'descripcion', 'capacidad', 'precio_por_noche'];

  router.param('id', validateObjectId);
  router.get('/', asyncRoute(controller.list));
  router.get('/:id', asyncRoute(controller.get));
  router.post('/', validateBody(fields), asyncRoute(controller.create));
  router.put('/:id', validateBody([...fields, 'activo']), asyncRoute(controller.update));
  router.delete('/:id', asyncRoute(controller.remove));
  return router;
}

module.exports = { tiposHabitacionRoutes };
