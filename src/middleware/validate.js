const { AppError } = require('../lib/errors');

/**
 * Construye un middleware para aceptar un cuerpo de objeto con campos permitidos.
 * @param {string[]} allowedFields Nombres de los campos aceptados.
 * @returns {import('express').RequestHandler} Middleware que pasa INVALID_BODY o UNEXPECTED_FIELD a next.
 */
function validateBody(allowedFields) {
  const allowed = new Set(allowedFields);
  return (req, res, next) => {
    if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
      return next(new AppError('El cuerpo de la petición no es válido', 400, 'INVALID_BODY'));
    }
    const unexpected = Object.keys(req.body).filter((key) => !allowed.has(key));
    if (unexpected.length) return next(new AppError('La petición contiene campos no admitidos', 400, 'UNEXPECTED_FIELD'));
    return next();
  };
}

module.exports = { validateBody };
