const { AppError } = require('../lib/errors');
const { parseUtcDate } = require('../lib/fechas');

function createDisponibilidadService(reservationsRepository) {
  return async function available({ desde, hasta, tipo_id }) {
    const start = parseUtcDate(desde, 'fecha de entrada');
    const end = parseUtcDate(hasta, 'fecha de salida');
    if (end <= start) throw new AppError('La salida debe ser posterior a la entrada', 400, 'INVALID_RANGE');
    if (tipo_id && !/^[a-f\d]{24}$/i.test(tipo_id)) throw new AppError('Tipo de habitación inválido', 400, 'INVALID_ROOM_TYPE');
    return reservationsRepository.findAvailableRooms(start, end, tipo_id);
  };
}

module.exports = { createDisponibilidadService };
