const logger = require('../lib/logger');
const { AppError } = require('../lib/errors');
const { databaseError } = require('../lib/database-error');
const { isApiRequest, isHtmlForm } = require('../lib/request-format');
const { serializar } = require('../lib/serializar');

function publicError(error) {
  if (error instanceof AppError) return error;
  if (error.type === 'entity.parse.failed') return new AppError('El cuerpo de la petición no es válido', 400, 'INVALID_BODY');
  if (error.type === 'entity.too.large') return new AppError('El cuerpo de la petición es demasiado grande', 413, 'BODY_TOO_LARGE');
  if (error instanceof URIError && error.status === 400) return new AppError('Identificador inválido', 400, 'INVALID_ID');
  return databaseError(error) || new AppError('Ocurrió un error interno.');
}

function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);
  const { status, code, message, details } = publicError(error);
  if (status >= 500) {
    logger.error({ err: { name: error.name, message: error.message, stack: error.stack }, path: req.path, method: req.method }, 'petición fallida');
  }
  const safeMessage = status < 500 ? message : 'Ocurrió un error interno.';
  if ((!isApiRequest(req) && req.accepts('html')) || isHtmlForm(req)) {
    return res.status(status).render('layouts/main', { title: 'Error', page: '../pages/error', message: safeMessage });
  }
  const response = { code, message: safeMessage };
  if (status < 500 && details !== undefined) response.details = serializar(details);
  return res.status(status).json({ error: response });
}

module.exports = { errorHandler };
