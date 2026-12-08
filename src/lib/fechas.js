const { AppError } = require('./errors');

function parseUtcDate(value, fieldName = 'fecha') {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new AppError(`${fieldName} debe tener formato AAAA-MM-DD`, 400, 'INVALID_DATE');
  }
  const date = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    throw new AppError(`${fieldName} no es una fecha válida`, 400, 'INVALID_DATE');
  }
  return date;
}

function daysBetween(start, end) {
  return Math.round((end.getTime() - start.getTime()) / 86400000);
}

function startOfToday(now = new Date()) {
  return new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
}

function dateInputToday(now = new Date()) {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function reservationOverlapFilter(start, end) {
  return { fecha_entrada: { $lt: end }, fecha_salida: { $gt: start } };
}

module.exports = { parseUtcDate, daysBetween, startOfToday, dateInputToday, reservationOverlapFilter };
