function requireAuth(req, res, next) {
  if (req.session && req.session.authenticated === true) return next();
  if (req.path.startsWith('/api/')) return res.status(401).json({ error: { code: 'UNAUTHENTICATED', message: 'Inicia sesión para continuar.' } });
  return res.redirect('/login');
}

module.exports = { requireAuth };
