const Cliente = require('../models/cliente.model');
const Reservacion = require('../models/reservacion.model');
const { AppError } = require('../lib/errors');
const { operation } = require('./common');

function createClientesRepository() {
  return {
    create: (client) => operation('createClient', async () => {
      const { _id } = await Cliente.create(client);
      return { insertedId: _id };
    }),
    findById: (id) => operation('findClientById', () => Cliente.findById(id).lean()),
    findByEmail: (email) => operation('findClientByEmail', () => Cliente.findOne({ email: email.toLowerCase() }).lean()),
    findByPhone: (phone, countryCode) => operation('findClientByPhone', async () => {
      const exact = await Cliente.findOne({ telefono: phone, codigo_pais: countryCode }).lean();
      if (exact || countryCode !== '52') return exact;
      const legacyCountry = { $or: [{ codigo_pais: null }, { codigo_pais: '' }, { codigo_pais: { $exists: false } }] };
      const legacyString = await Cliente.findOne({ telefono: phone, ...legacyCountry }).lean();
      if (legacyString || !Number.isSafeInteger(Number(phone))) return legacyString;
      // La comparación literal conserva el tipo BSON numérico de los registros de SQL.
      return Cliente.findOne({ ...legacyCountry, $expr: { $eq: ['$telefono', { $literal: Number(phone) }] } }).lean();
    }),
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
    update: (id, client) => operation('updateClient', () => Cliente.findByIdAndUpdate(
      id, { $set: client }, { new: true, runValidators: true, context: 'query' }
    ).lean()),
    delete: (id) => operation('deleteClient', async () => {
      if (await Reservacion.exists({ 'cliente.cliente_id': id })) {
        throw new AppError('El cliente tiene reservaciones', 409, 'IN_USE');
      }
      return Cliente.deleteOne({ _id: id });
    })
  };
}

module.exports = { createClientesRepository };
