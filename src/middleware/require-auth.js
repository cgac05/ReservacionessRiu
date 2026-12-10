const { isApiRequest } = require('../lib/request-format');

/**
 * Exige sesión en rutas protegidas.
 * @param {import('express').Request} req Petición con sesión opcional.
 * @param {import('express').Response} res Respuesta 401 JSON o redirección al login.
 * @param {import('express').NextFunction} next Continúa con una sesión válida.
 * @returns {import('express').Response|void} Respuesta o delegación a Express.
 */
function requireAuth(req, res, next) {
  if (req.session && req.session.authenticated === true) return next();
  if (isApiRequest(req)) return res.status(401).json({ error: { code: 'UNAUTHENTICATED', message: 'Inicia sesión para continuar.' } });
  return res.redirect('/login');
}

module.exports = { requireAuth };
