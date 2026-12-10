const { AppError } = require('../lib/errors');

function validateObjectId(req, res, next, id) {
  if (!/^[a-f\d]{24}$/i.test(id)) return next(new AppError('Identificador inválido', 400, 'INVALID_ID'));
  return next();
}

module.exports = { validateObjectId };
