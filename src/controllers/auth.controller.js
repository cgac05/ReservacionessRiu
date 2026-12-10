const { authenticate } = require('../services/auth.service');

/**
 * Crea los manejadores de inicio y cierre de sesión.
 * @returns {Object} Manejadores de Express.
 */
function authController() {
  return {
    /**
     * Renderiza el login o redirige a reservaciones si la sesión ya existe.
     * @param {import('express').Request} req Petición con sesión opcional.
     * @param {import('express').Response} res Respuesta HTML o redirección.
     * @returns {import('express').Response|void} Resultado de Express.
     */
    loginPage(req, res) {
      if (req.session?.authenticated) return res.redirect('/reservaciones');
      return res.render('layouts/main', { title: 'Iniciar sesión', page: '../pages/login', showNavigation: false, error: false });
    },
    /**
     * Verifica el acceso de demostración y renueva la sesión antes de redirigir.
     * @param {import('express').Request} req Petición con usuario y contrasena.
     * @param {import('express').Response} res Respuesta HTML 401 o redirección.
     * @param {import('express').NextFunction} next Recibe errores al guardar la sesión.
     * @returns {void} Envía la respuesta mediante Express.
     */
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
    /**
     * Destruye la sesión, borra la cookie y redirige al login.
     * @param {import('express').Request} req Petición con sesión.
     * @param {import('express').Response} res Respuesta de redirección.
     * @param {import('express').NextFunction} next Recibe errores al destruir la sesión.
     * @returns {void} Envía la respuesta mediante Express.
     */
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
