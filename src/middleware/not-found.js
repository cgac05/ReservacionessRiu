function apiNotFound(req, res) {
  return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'La ruta solicitada no existe.' } });
}

function pageNotFound(req, res) {
  return res.status(404).render('layouts/main', {
    title: 'No encontrado', page: '../pages/error', message: 'La página solicitada no existe.'
  });
}

module.exports = { apiNotFound, pageNotFound };
