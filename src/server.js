const { readEnv } = require('./config/env');
const { connectDatabase, closeDatabase } = require('./config/db');
const { createApp } = require('./app');
const logger = require('./lib/logger');

async function main() {
  const config = readEnv();
  const db = await connectDatabase(config);
  const server = createApp(db, config).listen(config.port, () => logger.info({ port: config.port }, 'servidor listo'));
  let closing = false;
  const shutdown = async (signal) => {
    if (closing) return;
    closing = true;
    logger.info({ signal }, 'cerrando servidor');
    server.close(async (error) => {
      if (error) logger.error({ err: { message: error.message } }, 'falló el cierre HTTP');
      try { await closeDatabase(); process.exitCode = error ? 1 : 0; }
      catch (closeError) { logger.error({ err: { message: closeError.message } }, 'falló el cierre de MongoDB'); process.exitCode = 1; }
    });
  };
  process.once('SIGINT', () => shutdown('SIGINT'));
  process.once('SIGTERM', () => shutdown('SIGTERM'));
}

main().catch((error) => { logger.error({ err: { message: error.message, stack: error.stack } }, 'no inició la aplicación'); process.exitCode = 1; });
