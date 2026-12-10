const { AppError } = require('../lib/errors');

/**
 * Valida que el parámetro de ruta tenga 24 dígitos hexadecimales.
 * @param {import('express').Request} req Petición en curso.
 * @param {import('express').Response} res Respuesta en curso.
 * @param {import('express').NextFunction} next Continúa o recibe un AppError 400 INVALID_ID.
 * @param {string} id Identificador de la ruta.
 * @returns {void} Continúa mediante next.
 */
function validateObjectId(req, res, next, id) {
  if (!/^[a-f\d]{24}$/i.test(id)) return next(new AppError('Identificador inválido', 400, 'INVALID_ID'));
  return next();
}

module.exports = { validateObjectId };
