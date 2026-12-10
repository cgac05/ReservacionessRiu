const { withLocks } = require('../lib/mutex');
const { AppError } = require('../lib/errors');
const { normalizePhone, isValidPhone, isValidCountryCode } = require('../lib/telefonos');

function clientValues(input) {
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
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || email.length > 150) throw new AppError('Escribe un correo electrónico válido', 400, 'INVALID_EMAIL');
  if (rawPhone && !isValidPhone(telefono)) throw new AppError('El teléfono debe contener entre 7 y 10 dígitos', 400, 'INVALID_PHONE');
  if (rawPhone && !isValidCountryCode(countryCode)) throw new AppError('Selecciona un país válido para el teléfono', 400, 'INVALID_COUNTRY_CODE');
  return { nombre, apellido, email, codigo_pais: countryCode, telefono };
}

function requiredClient(client) {
  if (!client) throw new AppError('No se encontró el cliente', 404, 'CLIENT_NOT_FOUND');
  return client;
}

/**
 * Construye las operaciones de contacto y consulta de historial.
 * @param {Object} repository Repositorio de clientes.
 * @param {Object} reservationsRepository Repositorio del historial de reservaciones.
 * @returns {Object} Operaciones asíncronas de clientes.
 * @throws {AppError} Las operaciones rechazan datos inválidos, clientes ausentes o bajas con referencias.
 */
function createClientesService(repository, reservationsRepository) {
  async function clientHistory(client) {
    const { count, reservations } = await reservationsRepository.historyByClient(client._id);
    return { client, reservationCount: count, reservations };
  }
  return {
    /**
     * Lista contactos con búsqueda y orden opcionales.
     * @param {Object} [filters] Texto q y orden sort.
     * @returns {Promise<*>} Lista de contactos.
     */
    list: (filters) => repository.list(filters),
    /**
     * Normaliza y busca un correo.
     * @param {string} email Correo de búsqueda.
     * @returns {Promise<*>} Cliente o null.
     * @throws {AppError} Correo inválido.
     */
    async findByEmail(email) {
      const normalized = String(email || '').trim().toLowerCase();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(normalized)) throw new AppError('Correo inválido', 400, 'INVALID_EMAIL');
      return repository.findByEmail(normalized);
    },
    /**
     * Busca por teléfono y añade el historial del huésped.
     * @param {string} phone Teléfono nacional.
     * @param {string} countryCode Lada internacional.
     * @returns {Promise<*>} Cliente, total e historial de reservaciones, o null.
     * @throws {AppError} Teléfono o lada inválidos.
     */
    async findForReservation(phone, countryCode) {
      const phoneKey = normalizePhone(phone);
      const countryKey = normalizePhone(countryCode);
      if (!isValidPhone(phoneKey) || !isValidCountryCode(countryKey)) throw new AppError('Selecciona un país y escribe un teléfono de 7 a 10 dígitos', 400, 'INVALID_PHONE');
      const client = await repository.findByPhone(phoneKey, countryKey);
      return client ? clientHistory(client) : null;
    },
    /**
     * Devuelve el contacto por identificador.
     * @param {string} id Identificador del cliente.
     * @returns {Promise<*>} Contacto encontrado.
     * @throws {AppError} Cliente inexistente.
     */
    async getClient(id) {
      return requiredClient(await repository.findById(id));
    },
    /**
     * Devuelve el contacto y sus últimas reservaciones.
     * @param {string} id Identificador del cliente.
     * @returns {Promise<*>} Contacto, total e historial.
     * @throws {AppError} Cliente inexistente.
     */
    async getDetail(id) {
      return clientHistory(requiredClient(await repository.findById(id)));
    },
    /**
     * Normaliza y actualiza el contacto.
     * @param {string} id Identificador del cliente.
     * @param {Object} input Datos de contacto.
     * @returns {Promise<*>} Cliente actualizado.
     * @throws {AppError} Datos inválidos, cliente inexistente o correo duplicado.
     */
    async updateClient(id, input) {
      return requiredClient(await repository.update(id, clientValues(input)));
    },
    /**
     * Borra un cliente sin reservaciones.
     * @param {string} id Identificador del cliente.
     * @returns {Promise<*>} Resultado con deletedCount.
     * @throws {AppError} Cliente inexistente o en uso.
     */
    async deleteClient(id) {
      return withLocks([`cliente:${String(id).toLowerCase()}`], async () => {
        const result = await repository.delete(id);
        requiredClient(result.deletedCount);
        return result;
      });
    },
    /**
     * Normaliza y registra un cliente.
     * @param {Object} input Datos de contacto.
     * @returns {Promise<*>} Cliente con su identificador.
     * @throws {AppError} Datos inválidos o correo duplicado.
     */
    async create(input) {
      const client = clientValues(input);
      const result = await repository.create(client);
      return { ...client, _id: result.insertedId };
    }
  };
}

module.exports = { createClientesService };
