require('dotenv').config();
const { readEnv } = require('../src/config/env');
const { connectDatabase, closeDatabase } = require('../src/config/db');
const schemas = {
  clientes: require('../src/models/schemas/clientes'),
  tipos_habitacion: require('../src/models/schemas/tipos-habitacion'),
  habitaciones: require('../src/models/schemas/habitaciones'),
  pagos: require('../src/models/schemas/pagos'),
  reservaciones: require('../src/models/schemas/reservaciones')
};
const indexes = require('../src/models/indexes');

async function migrateLegacyReservationFields(db) {
  const reservations = db.collection('reservaciones');
  const payments = db.collection('pagos');
  for await (const reservation of reservations.find({ $or: [{ clave_reserva: { $exists: true } }, { pagos: { $exists: true } }] })) {
    for (const legacyPayment of reservation.pagos || []) {
      const payment = {
        _id: legacyPayment.pago_id || new (require('mongodb').ObjectId)(),
        reservacion_id: reservation._id,
        fecha_pago: legacyPayment.fecha_pago,
        monto: legacyPayment.monto,
        metodo_pago: legacyPayment.metodo_pago,
        referencia: legacyPayment.referencia || null
      };
      await payments.updateOne({ _id: payment._id }, { $setOnInsert: payment }, { upsert: true });
    }
    await reservations.updateOne({ _id: reservation._id }, { $unset: { clave_reserva: '', pagos: '' } });
  }
}

async function main() {
  const db = await connectDatabase(readEnv());
  try {
    let existing = new Set((await db.listCollections({}, { nameOnly: true }).toArray()).map((item) => item.name));
    for (const [name, schema] of Object.entries(schemas)) {
      if (!existing.has(name)) {
        await db.createCollection(name, { validator: { $jsonSchema: schema }, validationLevel: 'strict', validationAction: 'error' });
        existing.add(name);
      }
    }
    if (existing.has('reservaciones')) {
      await db.command({ collMod: 'reservaciones', validator: {}, validationLevel: 'off' });
      const reservationCollection = db.collection('reservaciones');
      const legacyIndex = (await reservationCollection.indexes()).find((index) => index.name === 'uq_reservaciones_clave');
      if (legacyIndex) await reservationCollection.dropIndex(legacyIndex.name);
    }
    await migrateLegacyReservationFields(db);
    for (const [name, schema] of Object.entries(schemas)) {
      await db.command({ collMod: name, validator: { $jsonSchema: schema }, validationLevel: 'strict', validationAction: 'error' });
      if (indexes[name]) await db.collection(name).createIndexes(indexes[name]);
    }
    if (existing.has('counters')) await db.collection('counters').drop();
  } finally { await closeDatabase(); }
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
