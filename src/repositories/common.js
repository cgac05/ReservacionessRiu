const logger = require('../lib/logger');
const { AppError } = require('../lib/errors');

function operation(name, work) {
  return work().catch((error) => {
    logger.error({ err: { name: error.name, message: error.message }, operation: name }, 'fallo de persistencia');
    if (error instanceof AppError) throw error;
    if (error.code === 11000) throw new AppError('El registro ya existe', 409, 'DUPLICATE');
    throw new AppError('No se pudo completar la operación de base de datos', 500, 'DATABASE_ERROR', { cause: error });
  });
}

module.exports = { operation };
