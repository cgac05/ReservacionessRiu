const { Error: { ValidationError, CastError } } = require('mongoose');
const logger = require('./logger');

class AppError extends Error {
  constructor(message, status = 500, code = 'INTERNAL_ERROR', options = {}) {
    super(message, options);
    this.name = 'AppError';
    this.status = status;
    this.code = code;
    if (options.details !== undefined) this.details = options.details;
  }
}

// Traduce los errores conocidos de Mongoose a un AppError con su código HTTP.
function traducirError(e) {
  if (e instanceof AppError) return e;
  if (e instanceof ValidationError) {
    const details = {};
    for (const [campo, problema] of Object.entries(e.errors)) details[campo] = problema.message;
    return new AppError('Revisa los datos del registro', 400, 'VALIDATION_ERROR', { details });
  }
  if (e instanceof CastError) return new AppError('Identificador inválido', 400, 'INVALID_ID');
  if (e.code === 11000) {
    const details = {};
    for (const campo of Object.keys(e.keyPattern || {})) details[campo] = 'Este valor ya está registrado';
    return new AppError('El registro ya existe', 409, 'DUPLICATE', { details });
  }
  return null;
}

// Respuesta de error de la API: { error: { code, message, details } }, la forma que lee public/js/api.js.
function responderError(res, e, mensaje) {
  const error = traducirError(e);
  if (!error) {
    logger.error({ err: { name: e.name, message: e.message } }, mensaje);
    return res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: mensaje } });
  }
  const body = { code: error.code, message: error.message };
  if (error.details) body.details = error.details;
  return res.status(error.status).json({ error: body });
}

module.exports = { AppError, traducirError, responderError };
