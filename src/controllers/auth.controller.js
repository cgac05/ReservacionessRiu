const { authenticate } = require('../services/auth.service');

function authController() {
  return {
    loginPage(req, res) {
      if (req.session?.authenticated) return res.redirect('/reservaciones');
      return res.render('layouts/main', { title: 'Iniciar sesión', page: '../pages/login', showNavigation: false, error: false });
    },
    login(req, res, next) {
      if (!authenticate(req.body.usuario, req.body.contrasena)) {
        return res.status(401).render('layouts/main', { title: 'Iniciar sesión', page: '../pages/login', showNavigation: false, error: true });
      }
      return req.session.regenerate((error) => {
        if (error) return next(error);
        req.session.authenticated = true;
        req.session.save((saveError) => {
          if (saveError) return next(saveError);
          return res.redirect('/reservaciones');
        });
      });
    },
    logout(req, res, next) {
      req.session.destroy((error) => {
        if (error) return next(error);
        res.clearCookie('riu.sid');
        return res.redirect('/login');
      });
    }
  };
}

module.exports = { authController };
