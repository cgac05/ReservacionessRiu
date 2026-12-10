/**
 * Adapta un controlador asíncrono al manejo de errores de Express 4.
 * @param {Function} handler Controlador que recibe req, res y next.
 * @returns {import('express').RequestHandler} Manejador que pasa los rechazos a next.
 */
module.exports = (handler) => (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);
