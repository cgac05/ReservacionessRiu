const path = require('node:path');
const express = require('express');
const ejs = require('ejs');
const session = require('express-session');
const { MongoStore } = require('connect-mongo');
const mongoose = require('mongoose');
const authRoutes = require('./routes/auth.routes');
const clientesRoutes = require('./routes/clientes.routes');
const tiposHabitacionRoutes = require('./routes/tipos-habitacion.routes');
const habitacionesRoutes = require('./routes/habitaciones.routes');
const reservacionesRoutes = require('./routes/reservaciones.routes');
const pagesRoutes = require('./routes/pages.routes');
const { requireAuth } = require('./middleware/require-auth');
const { apiNotFound, pageNotFound } = require('./middleware/not-found');
const { errorHandler } = require('./middleware/error-handler');

const sessionTtl = 8 * 60 * 60;

function createApp(config, { app = express(), connect } = {}) {
  app.set('trust proxy', 1);
  // Se registra EJS explícitamente: Express lo carga con un require dinámico
  // que el empaquetador de Vercel no detecta, y el módulo queda fuera del despliegue.
  app.engine('ejs', ejs.__express);
  app.set('view engine', 'ejs');
  app.set('views', path.join(__dirname, '..', 'views'));
  app.use(express.urlencoded({ extended: false, limit: '32kb' }));
  app.use(express.json({ limit: '32kb' }));

  // La sesión se guarda en MongoDB; se crea cuando ya existe la conexión.
  let sessionMiddleware;
  app.use(async (req, res, next) => {
    try {
      if (connect) await connect();
      if (!sessionMiddleware) {
        sessionMiddleware = session({
          name: 'riu.sid', secret: config.sessionSecret, resave: false, saveUninitialized: false,
          store: MongoStore.create({ client: mongoose.connection.getClient(), dbName: config.dbName, collectionName: 'sesiones', ttl: sessionTtl }),
          cookie: { httpOnly: true, sameSite: 'lax', secure: config.nodeEnv === 'production', maxAge: sessionTtl * 1000 }
        });
      }
      sessionMiddleware(req, res, next);
    } catch (e) {
      next(e);
    }
  });
  app.use((req, res, next) => {
    res.locals.authenticated = req.session?.authenticated === true;
    res.locals.showNavigation = true;
    next();
  });

  app.use('/public', express.static(path.join(__dirname, '..', 'public')));
  app.use('/recursos', express.static(path.join(__dirname, '..', 'vistas', 'recursos')));
  app.use('/imagenes', express.static(path.join(__dirname, '..', 'vistas', 'imagenes')));
  app.use('/assets/adminlte', express.static(path.join(process.cwd(), 'node_modules', 'admin-lte', 'dist')));
  app.use('/assets/bootstrap', express.static(path.join(process.cwd(), 'node_modules', 'bootstrap', 'dist')));
  app.use('/assets/jquery', express.static(path.join(process.cwd(), 'node_modules', 'jquery', 'dist')));

  app.use(authRoutes);
  app.use(requireAuth);

  app.use('/api/clientes', clientesRoutes);
  app.use('/api/tipos-habitacion', tiposHabitacionRoutes);
  app.use('/api/habitaciones', habitacionesRoutes);
  app.use('/api', reservacionesRoutes);
  app.use('/api', apiNotFound);
  app.use(pagesRoutes);
  app.use(pageNotFound);
  app.use(errorHandler);
  return app;
}

module.exports = { createApp };
