const logger = require('../lib/logger');
const { AppError } = require('../lib/errors');
const { databaseError } = require('../lib/database-error');

async function operation(name, work) {
  try {
    return await work();
  } catch (error) {
    if (error instanceof AppError) throw error;
    const translated = databaseError(error);
    if (translated) throw translated;
    logger.error({ err: { name: error.name, message: error.message }, operation: name }, 'fallo de persistencia');
    throw new AppError('No se pudo completar la operación de base de datos', 500, 'DATABASE_ERROR', { cause: error });
  }
}

module.exports = { operation };
