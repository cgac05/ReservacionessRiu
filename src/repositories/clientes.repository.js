const { operation } = require('./common');

function createClientesRepository(db) {
  const clients = db.collection('clientes');
  return {
    create: (client) => operation('createClient', () => clients.insertOne({ ...client, email: client.email.toLowerCase(), fecha_registro: new Date() })),
    findById: (id) => operation('findClientById', () => clients.findOne({ _id: id })),
    findByEmail: (email) => operation('findClientByEmail', () => clients.findOne({ email: email.toLowerCase() })),
    findByPhone: (phone, countryCode) => operation('findClientByPhone', async () => {
      const exact = await clients.findOne({ telefono: phone, codigo_pais: countryCode });
      if (exact || countryCode !== '52') return exact;
      // Compatibilidad con el cliente migrado desde SQL, cuyo teléfono estaba plano
      // pero no tenía lada almacenada.
      const legacyCountry = { $or: [{ codigo_pais: null }, { codigo_pais: '' }, { codigo_pais: { $exists: false } }] };
      const legacyString = await clients.findOne({ telefono: phone, ...legacyCountry });
      if (legacyString || !Number.isSafeInteger(Number(phone))) return legacyString;
      return clients.findOne({ telefono: Number(phone), ...legacyCountry });
    }),
    list: () => operation('listClients', () => clients.find({}, { projection: { nombre: 1, apellido: 1, email: 1, codigo_pais: 1, telefono: 1 } }).sort({ apellido: 1, nombre: 1 }).toArray())
  };
}

module.exports = { createClientesRepository };
