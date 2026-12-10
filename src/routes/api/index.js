const { Router } = require('express');
const { apiNotFound } = require('../../middleware/not-found');
const { clientesRoutes } = require('./clientes.routes');
const { tiposHabitacionRoutes } = require('./tipos-habitacion.routes');
const { habitacionesRoutes } = require('./habitaciones.routes');
const { reservacionesRoutes } = require('./reservaciones.routes');

function apiRoutes(services) {
  const router = Router();
  router.use('/clientes', clientesRoutes(services.clientes));
  router.use('/tipos-habitacion', tiposHabitacionRoutes(services.catalogos));
  router.use('/habitaciones', habitacionesRoutes(services.catalogos));
  router.use(reservacionesRoutes(services));
  router.use(apiNotFound);
  return router;
}

module.exports = { apiRoutes };
