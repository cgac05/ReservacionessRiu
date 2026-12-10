const path = require('node:path');
const express = require('express');
const session = require('express-session');
const { createCatalogosRepository } = require('./repositories/catalogos.repository');
const { createClientesRepository } = require('./repositories/clientes.repository');
const { createReservacionesRepository } = require('./repositories/reservaciones.repository');
const { createPagosRepository } = require('./repositories/pagos.repository');
const { createCatalogosService } = require('./services/catalogos.service');
const { createClientesService } = require('./services/clientes.service');
const { createDisponibilidadService } = require('./services/disponibilidad.service');
const { createReservacionesService } = require('./services/reservaciones.service');
const { createPagosService } = require('./services/pagos.service');
const { createRoutes } = require('./routes/index.routes');
const { errorHandler } = require('./middleware/error-handler');
const { requireAuth } = require('./middleware/require-auth');
const { authController } = require('./controllers/auth.controller');
const { validateBody } = require('./middleware/validate');
const { pageNotFound } = require('./middleware/not-found');

function createServices() {
  const catalogosRepository = createCatalogosRepository();
  const clientesRepository = createClientesRepository();
  const reservacionesRepository = createReservacionesRepository();
  const pagosRepository = createPagosRepository();
  return {
    catalogos: createCatalogosService(catalogosRepository),
    clientes: createClientesService(clientesRepository, reservacionesRepository),
    disponibilidad: createDisponibilidadService(reservacionesRepository),
    reservaciones: createReservacionesService({ repository: reservacionesRepository, clientsRepository: clientesRepository, paymentsRepository: pagosRepository }),
    pagos: createPagosService(reservacionesRepository, pagosRepository)
  };
}

function createApp(config, services = createServices()) {
  const app = express();
  app.set('view engine', 'ejs');
  app.set('views', path.join(__dirname, '..', 'views'));
  app.use(express.urlencoded({ extended: false, limit: '32kb' }));
  app.use(express.json({ limit: '32kb' }));
  app.use(session({
    name: 'riu.sid', secret: config.sessionSecret, resave: false, saveUninitialized: false,
    cookie: { httpOnly: true, sameSite: 'lax', secure: config.nodeEnv === 'production', maxAge: 8 * 60 * 60 * 1000 }
  }));
  app.use((req, res, next) => { res.locals.authenticated = req.session?.authenticated === true; res.locals.showNavigation = true; next(); });
  app.use('/public', express.static(path.join(__dirname, '..', 'public')));
  app.use('/recursos', express.static(path.join(__dirname, '..', 'vistas', 'recursos')));
  app.use('/imagenes', express.static(path.join(__dirname, '..', 'vistas', 'imagenes')));
  app.use('/assets/adminlte', express.static(path.join(process.cwd(), 'node_modules', 'admin-lte', 'dist')));
  app.use('/assets/bootstrap', express.static(path.join(process.cwd(), 'node_modules', 'bootstrap', 'dist')));
  app.use('/assets/jquery', express.static(path.join(process.cwd(), 'node_modules', 'jquery', 'dist')));
  const auth = authController();
  app.get('/login', auth.loginPage);
  app.post('/auth/login', validateBody(['usuario', 'contrasena']), auth.login);
  app.use(requireAuth);
  app.use(createRoutes(services));
  app.use(pageNotFound);
  app.use(errorHandler);
  return app;
}

module.exports = { createApp };
