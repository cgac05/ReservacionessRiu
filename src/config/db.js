const mongoose = require('mongoose');
const logger = require('../lib/logger');

// Las colecciones y los índices se administran desde db:init.
mongoose.set('autoCreate', false);
mongoose.set('autoIndex', false);

let connectionPromise;

async function connectDatabase({ mongoUri, dbName }) {
  if (!connectionPromise) {
    connectionPromise = mongoose.connect(mongoUri, {
      dbName,
      appName: 'reservaciones-riu',
      serverSelectionTimeoutMS: 10000
    }).then(() => {
      const { host, name } = mongoose.connection;
      logger.info({ host, dbName: name }, 'MongoDB conectado');
      return mongoose.connection.db;
    }).catch((error) => {
      connectionPromise = undefined;
      throw error;
    });
  }
  return connectionPromise;
}

mongoose.connection.on('disconnected', () => {
  logger.info({}, 'MongoDB desconectado');
});

mongoose.connection.on('reconnected', () => {
  logger.info({}, 'MongoDB reconectado');
});

async function closeDatabase() {
  await mongoose.disconnect();
  connectionPromise = undefined;
}

module.exports = { connectDatabase, closeDatabase };
