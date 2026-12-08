const logger = require('../lib/logger');

function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);
  const status = Number.isInteger(error.status) ? error.status : 500;
  logger.error({ err: { name: error.name, message: error.message, stack: error.stack }, path: req.path, method: req.method }, 'petición fallida');
  const browserForm = req.get('sec-fetch-mode') === 'navigate'
    && req.is('application/x-www-form-urlencoded');
  if ((req.accepts('html') && !req.path.startsWith('/api/')) || browserForm) {
    return res.status(status).render('layouts/main', { title: 'Error', page: '../pages/error', message: status < 500 ? error.message : 'Ocurrió un error interno.' });
  }
  return res.status(status).json({ error: { code: error.code || 'INTERNAL_ERROR', message: status < 500 ? error.message : 'Ocurrió un error interno.' } });
}

module.exports = { errorHandler };
