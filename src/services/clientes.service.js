const { AppError } = require('../lib/errors');
const { normalizePhone, isValidPhone, isValidCountryCode } = require('../lib/telefonos');

function createClientesService(repository, reservationsRepository) {
  return {
    list: () => repository.list(),
    async findByEmail(email) {
      const normalized = String(email || '').trim().toLowerCase();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(normalized)) throw new AppError('Correo inválido', 400, 'INVALID_EMAIL');
      return repository.findByEmail(normalized);
    },
    async findForReservation(phone, countryCode) {
      const phoneKey = normalizePhone(phone);
      const countryKey = normalizePhone(countryCode);
      if (!isValidPhone(phoneKey) || !isValidCountryCode(countryKey)) throw new AppError('Selecciona un país y escribe un teléfono de 7 a 10 dígitos', 400, 'INVALID_PHONE');
      const client = await repository.findByPhone(phoneKey, countryKey);
      if (!client) return null;
      const { count, reservations } = await reservationsRepository.historyByClient(client._id);
      return { client, reservationCount: count, reservations };
    },
    async create(input) {
      const nombre = String(input.nombre || '').trim();
      const apellido = String(input.apellido || '').trim();
      const email = String(input.email || '').trim().toLowerCase();
      const rawPhone = String(input.telefono || '').trim();
      const telefono = rawPhone ? normalizePhone(rawPhone) : null;
      // The application is for a Mexican hotel; older open forms may not yet
      // include the country selector, so use Mexico as the safe local default.
      const countryCode = rawPhone ? normalizePhone(input.codigo_pais || '52') : null;
      if (!nombre || nombre.length > 100) throw new AppError('Escribe un nombre de hasta 100 caracteres', 400, 'INVALID_NAME');
      if (!apellido || apellido.length > 100) throw new AppError('Escribe un apellido de hasta 100 caracteres', 400, 'INVALID_LAST_NAME');
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new AppError('Escribe un correo electrónico válido', 400, 'INVALID_EMAIL');
      if (rawPhone && !isValidPhone(telefono)) throw new AppError('El teléfono debe contener entre 7 y 10 dígitos', 400, 'INVALID_PHONE');
      if (rawPhone && !isValidCountryCode(countryCode)) throw new AppError('Selecciona un país válido para el teléfono', 400, 'INVALID_COUNTRY_CODE');
      const client = { nombre, apellido, email, codigo_pais: countryCode, telefono };
      const result = await repository.create(client);
      return { ...client, _id: result.insertedId };
    }
  };
}

module.exports = { createClientesService };
