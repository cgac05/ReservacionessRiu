const express = require('express');
const { timingSafeEqual } = require('node:crypto');

const router = express.Router();

// Acceso de demostración del proyecto.
const USUARIO = 'admin';
const CONTRASENA = 'riu2026';

function iguales(valor, esperado) {
  const a = Buffer.from(String(valor || ''));
  const b = Buffer.from(esperado);
  return a.length === b.length && timingSafeEqual(a, b);
}

const vistaLogin = { title: 'Iniciar sesión', page: '../pages/login', showNavigation: false };

// GET /login: muestra el formulario de inicio de sesión (si ya hay sesión, redirige a reservaciones).
router.get('/login', (req, res) => {
  if (req.session?.authenticated) return res.redirect('/reservaciones');
  res.render('layouts/main', { ...vistaLogin, error: false });
});

// POST /auth/login: valida usuario y contraseña, crea la sesión y redirige a reservaciones.
router.post('/auth/login', (req, res, next) => {
  const usuarioValido = iguales(req.body.usuario, USUARIO);
  const contrasenaValida = iguales(req.body.contrasena, CONTRASENA);
  if (!usuarioValido || !contrasenaValida) {
    return res.status(401).render('layouts/main', { ...vistaLogin, error: true });
  }
  req.session.regenerate((error) => {
    if (error) return next(error);
    req.session.authenticated = true;
    req.session.save((errorGuardar) => {
      if (errorGuardar) return next(errorGuardar);
      res.redirect('/reservaciones');
    });
  });
});

// POST /auth/logout: destruye la sesión, borra la cookie y regresa al login.
router.post('/auth/logout', (req, res, next) => {
  req.session.destroy((error) => {
    if (error) return next(error);
    res.clearCookie('riu.sid');
    res.redirect('/login');
  });
});

module.exports = router;
