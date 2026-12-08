const DAY_MS = 24 * 60 * 60 * 1000;
const WEEK_MS = 7 * DAY_MS;

function calculateCancellation(paidCents, millisecondsUntilCheckIn) {
  if (paidCents < 0n || !Number.isFinite(millisecondsUntilCheckIn)) throw new TypeError('Datos de cancelación inválidos');
  let penaltyPercent;
  if (millisecondsUntilCheckIn < DAY_MS) penaltyPercent = 100;
  else if (millisecondsUntilCheckIn < WEEK_MS) penaltyPercent = 50;
  else penaltyPercent = 25;
  const refundPercent = 100 - penaltyPercent;
  const refundCents = (paidCents * BigInt(refundPercent) + 50n) / 100n;
  return { penaltyPercent, refundCents, penaltyCents: paidCents - refundCents };
}

module.exports = { DAY_MS, WEEK_MS, calculateCancellation };
