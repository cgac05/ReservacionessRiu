const { Error: { ValidationError, CastError } } = require('mongoose');
const { AppError } = require('./errors');

function databaseError(error) {
  if (error instanceof ValidationError) {
    const details = Object.fromEntries(Object.entries(error.errors).map(([field, issue]) => [field, issue.message]));
    return new AppError('Revisa los datos del registro', 400, 'VALIDATION_ERROR', { details });
  }
  if (error instanceof CastError) return new AppError('Identificador inválido', 400, 'INVALID_ID');
  if (error.code === 11000) {
    const fields = Object.keys(error.keyPattern || {});
    const details = fields.length ? Object.fromEntries(fields.map((field) => [field, 'Este valor ya está registrado'])) : undefined;
    return new AppError('El registro ya existe', 409, 'DUPLICATE', { details });
  }
  return null;
}

module.exports = { databaseError };
