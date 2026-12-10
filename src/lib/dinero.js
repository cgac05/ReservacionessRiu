const { Decimal128 } = require('mongoose').Types;
const { AppError } = require('./errors');

function toCents(value, field = 'importe') {
  const text = typeof value === 'string' ? value : String(value);
  if (!/^\d+(\.\d{1,2})?$/.test(text)) {
    throw new AppError(`${field} debe ser un importe positivo con hasta dos decimales`, 400, 'INVALID_AMOUNT');
  }
  const [whole, fraction = ''] = text.split('.');
  const cents = BigInt(whole) * 100n + BigInt((fraction + '00').slice(0, 2));
  return cents;
}

function fromCents(cents) {
  const amount = (cents / 100n).toString() + '.' + (cents % 100n).toString().padStart(2, '0');
  return Decimal128.fromString(amount);
}

function decimalCents(value) {
  return toCents(value.toString());
}

module.exports = { toCents, fromCents, decimalCents };
