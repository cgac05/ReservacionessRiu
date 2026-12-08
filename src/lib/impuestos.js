const IVA_PORCENTAJE = 16;

function splitIncludedTax(grossCents, rate = IVA_PORCENTAJE) {
  if (typeof grossCents !== 'bigint' || grossCents < 0n || !Number.isInteger(rate) || rate < 0 || rate > 100) {
    throw new TypeError('Importe o tasa de IVA inválidos');
  }
  const rateBigInt = BigInt(rate);
  const taxCents = (grossCents * rateBigInt + (100n + rateBigInt) / 2n) / (100n + rateBigInt);
  return { baseCents: grossCents - taxCents, ivaCents: taxCents, grossCents };
}

module.exports = { IVA_PORCENTAJE, splitIncludedTax };
