const Cliente = require('../models/cliente.model');
const Reservacion = require('../models/reservacion.model');
const { AppError } = require('../lib/errors');
const { operation } = require('./common');

/**
 * Construye el acceso a contactos mediante Mongoose.
 * @returns {Object} Consultas y escrituras asíncronas de clientes.
 * @throws {AppError} Las operaciones traducen errores de persistencia y bloquean bajas con reservaciones.
 */
function createClientesRepository() {
  return {
    /**
     * Inserta un cliente con su esquema.
     * @param {Object} client Datos de contacto.
     * @returns {Promise<*>} Resultado con insertedId.
     * @throws {AppError} Si falla la operación de persistencia.
     */
    create: (client) => operation('createClient', async () => {
      const { _id } = await Cliente.create(client);
      return { insertedId: _id };
    }),
    /**
     * Consulta un contacto por identificador.
     * @param {string|Object} id Identificador del cliente.
     * @returns {Promise<*>} Documento plano o null.
     * @throws {AppError} Si falla la operación de persistencia.
     */
    findById: (id) => operation('findClientById', () => Cliente.findById(id).lean()),
    /**
     * Consulta un contacto por correo normalizado.
     * @param {string} email Correo del cliente.
     * @returns {Promise<*>} Documento plano o null.
     * @throws {AppError} Si falla la operación de persistencia.
     */
    findByEmail: (email) => operation('findClientByEmail', () => Cliente.findOne({ email: email.toLowerCase() }).lean()),
    /**
     * Consulta teléfono y lada y admite registros mexicanos legados.
     * @param {string} phone Teléfono nacional.
     * @param {string} countryCode Lada internacional.
     * @returns {Promise<*>} Documento plano o null.
     * @throws {AppError} Si falla la operación de persistencia.
     */
    findByPhone: (phone, countryCode) => operation('findClientByPhone', async () => {
      const exact = await Cliente.findOne({ telefono: phone, codigo_pais: countryCode }).lean();
      if (exact || countryCode !== '52') return exact;
      const legacyCountry = { $or: [{ codigo_pais: null }, { codigo_pais: '' }, { codigo_pais: { $exists: false } }] };
      const legacyString = await Cliente.findOne({ telefono: phone, ...legacyCountry }).lean();
      if (legacyString || !Number.isSafeInteger(Number(phone))) return legacyString;
      // La comparación literal conserva el tipo BSON numérico de los registros de SQL.
      return Cliente.findOne({ ...legacyCountry, $expr: { $eq: ['$telefono', { $literal: Number(phone) }] } }).lean();
    }),
    /**
     * Proyecta los contactos filtrados por texto.
     * @param {Object} [filters] Texto q y orden sort.
     * @returns {Promise<*>} Documentos planos ordenados por apellido y nombre.
     * @throws {AppError} Si falla la operación de persistencia.
     */
    list: ({ q, sort } = {}) => operation('listClients', () => {
      const search = String(q ?? '').trim();
      const filter = {};
      if (search) {
        const regex = new RegExp(search.replace(/[.*+?^\${}()|[\]\\]/g, '\\$&'), 'i');
        filter.$or = ['nombre', 'apellido', 'email'].map((field) => ({ [field]: regex }));
      }
      const order = sort === 'desc' ? -1 : 1;
      return Cliente.find(filter).select('nombre apellido email codigo_pais telefono')
        .sort({ apellido: order, nombre: order }).lean();
    }),
    /**
     * Actualiza los campos de contacto con validadores.
     * @param {string} id Identificador del cliente.
     * @param {Object} client Campos de contacto.
     * @returns {Promise<*>} Documento actualizado o null.
     * @throws {AppError} Si falla la operación de persistencia.
     */
    update: (id, client) => operation('updateClient', () => Cliente.findByIdAndUpdate(
      id, { $set: client }, { new: true, runValidators: true, context: 'query' }
    ).lean()),
    /**
     * Borra el contacto cuando ninguna reservación lo referencia.
     * @param {string} id Identificador del cliente.
     * @returns {Promise<*>} Resultado de eliminación.
     * @throws {AppError} Cliente en uso.
     */
    delete: (id) => operation('deleteClient', async () => {
      if (await Reservacion.exists({ 'cliente.cliente_id': id })) {
        throw new AppError('El cliente tiene reservaciones', 409, 'IN_USE');
      }
      return Cliente.deleteOne({ _id: id });
    })
  };
}

module.exports = { createClientesRepository };
