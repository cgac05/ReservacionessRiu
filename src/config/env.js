require('dotenv').config();

function readEnv() {
  const env = process.env;
  const mongoUri = env.MONGODB_URI?.trim();
  if (!mongoUri) throw new Error('Define MONGODB_URI en .env con la cadena de Atlas');
  const nodeEnv = env.NODE_ENV || 'development';
  // En desarrollo se usa un secreto fijo; en producción es obligatorio definirlo.
  const sessionSecret = env.SESSION_SECRET || (nodeEnv === 'production' ? '' : 'reservaciones-riu-local-development-session-secret');
  if (sessionSecret.length < 32) throw new Error('SESSION_SECRET debe tener al menos 32 caracteres');
  return {
    nodeEnv,
    port: Number(env.PORT) || 3000,
    mongoUri,
    dbName: env.MONGODB_DB || 'reservaciones_riu',
    sessionSecret
  };
}

module.exports = { readEnv };
