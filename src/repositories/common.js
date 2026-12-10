const logger = require('../lib/logger');
const { AppError } = require('../lib/errors');
const { databaseError } = require('../lib/database-error');

/**
 * Ejecuta una operación y traduce los errores de persistencia a AppError.
 * @param {string} name Nombre para el registro de fallos.
 * @param {Function} work Operación síncrona o asíncrona a ejecutar.
 * @returns {Promise<*>} Resultado original de la operación.
 * @throws {AppError} Error de aplicación, validación, conversión, duplicado o base de datos.
 */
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
