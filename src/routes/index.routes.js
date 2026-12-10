const { Router } = require('express');
const { apiRoutes } = require('./api');
const { pagesRoutes } = require('./pages.routes');

function createRoutes(services) {
  const router = Router();
  router.use('/api', apiRoutes(services));
  router.use(pagesRoutes(services));
  return router;
}

module.exports = { createRoutes };
