const path = require('node:path');
require('dotenv').config({ path: path.resolve(process.cwd(), '.env') });

function readEnv(source = process.env) {
  const port = Number(source.PORT || 3000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('PORT debe ser un entero entre 1 y 65535');
  }
  const nodeEnv = source.NODE_ENV || 'development';
  const uri = source.MONGODB_URI?.trim();
  if (!uri) {
    throw new Error('Define MONGODB_URI en .env con la cadena mongodb+srv de Atlas');
  }
  const dbName = source.MONGODB_DB || 'reservaciones_riu';
  const localSessionSecret = 'reservaciones-riu-local-development-session-secret';
  const sessionSecret = source.SESSION_SECRET || (nodeEnv === 'production' ? '' : localSessionSecret);
  if (Buffer.byteLength(sessionSecret, 'utf8') < 32) {
    throw new Error('En producción SESSION_SECRET debe tener al menos 32 bytes');
  }
  return { nodeEnv, port, mongoUri: uri, dbName, sessionSecret };
}

module.exports = { readEnv };
