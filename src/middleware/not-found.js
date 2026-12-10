/**
 * Responde 404 JSON para rutas desconocidas de la API.
 * @param {import('express').Request} req Petición sin ruta.
 * @param {import('express').Response} res Respuesta JSON.
 * @returns {import('express').Response} Respuesta 404.
 */
function apiNotFound(req, res) {
  return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'La ruta solicitada no existe.' } });
}

/**
 * Renderiza la página HTML 404 para rutas de pantalla desconocidas.
 * @param {import('express').Request} req Petición sin ruta.
 * @param {import('express').Response} res Respuesta HTML.
 * @returns {void} Envía la página por Express.
 */
function pageNotFound(req, res) {
  return res.status(404).render('layouts/main', {
    title: 'No encontrado', page: '../pages/error', message: 'La página solicitada no existe.'
  });
}

module.exports = { apiNotFound, pageNotFound };
