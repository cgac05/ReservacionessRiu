const { Types: { ObjectId, Decimal128 } } = require('mongoose');

function serializar(value) {
  if (value instanceof ObjectId || value instanceof Decimal128) return value.toString();
  if (value instanceof Date) return value.toJSON();
  if (Array.isArray(value)) return value.map(serializar);
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, serializar(item)]));
  }
  return value;
}

module.exports = { serializar };
