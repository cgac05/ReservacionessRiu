const logger = require('../lib/logger');
const { AppError } = require('../lib/errors');
const { Error: { ValidationError, CastError } } = require('mongoose');

async function operation(name, work) {
  try {
    return await work();
  } catch (error) {
    if (error instanceof AppError) throw error;
    if (error instanceof ValidationError) {
      const details = Object.fromEntries(Object.entries(error.errors).map(([field, issue]) => [field, issue.message]));
      throw new AppError('Revisa los datos del registro', 400, 'VALIDATION_ERROR', { details });
    }
    if (error instanceof CastError) throw new AppError('Identificador inválido', 400, 'INVALID_ID');
    if (error.code === 11000) throw new AppError('El registro ya existe', 409, 'DUPLICATE');
    logger.error({ err: { name: error.name, message: error.message }, operation: name }, 'fallo de persistencia');
    throw new AppError('No se pudo completar la operación de base de datos', 500, 'DATABASE_ERROR', { cause: error });
  }
}

module.exports = { operation };
