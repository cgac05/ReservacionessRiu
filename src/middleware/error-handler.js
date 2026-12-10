const logger = require('../lib/logger');
const { AppError } = require('../lib/errors');
const { databaseError } = require('../lib/database-error');
const { isApiRequest } = require('../lib/request-format');
const { serializar } = require('../lib/serializar');

/**
 * Convierte un error de aplicación, análisis HTTP o base de datos en un error público.
 * @param {Error} error Error original.
 * @returns {AppError} Error apto para el cliente.
 */
function publicError(error) {
  if (error instanceof AppError) return error;
  if (error.type === 'entity.parse.failed') return new AppError('El cuerpo de la petición no es válido', 400, 'INVALID_BODY');
  if (error.type === 'entity.too.large') return new AppError('El cuerpo de la petición es demasiado grande', 413, 'BODY_TOO_LARGE');
  if (error instanceof URIError && error.status === 400) return new AppError('Identificador inválido', 400, 'INVALID_ID');
  return databaseError(error) || new AppError('Ocurrió un error interno.');
}

/**
 * Envía un error JSON en la API o renderiza la página de error.
 * @param {Error} error Error producido durante la petición.
 * @param {import('express').Request} req Petición en curso.
 * @param {import('express').Response} res Respuesta HTTP.
 * @param {import('express').NextFunction} next Recibe el error si ya se enviaron las cabeceras.
 * @returns {import('express').Response|void} Respuesta o delegación a Express.
 */
function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);
  const { status, code, message, details } = publicError(error);
  if (status >= 500) {
    logger.error({ err: { name: error.name, message: error.message, stack: error.stack }, path: req.path, method: req.method }, 'petición fallida');
  }
  const safeMessage = status < 500 ? message : 'Ocurrió un error interno.';
  if (!isApiRequest(req) && req.accepts('html')) {
    return res.status(status).render('layouts/main', { title: 'Error', page: '../pages/error', message: safeMessage });
  }
  const response = { code, message: safeMessage };
  if (status < 500 && details !== undefined) response.details = serializar(details);
  return res.status(status).json({ error: response });
}

module.exports = { errorHandler };
