const { createHash } = require('node:crypto');
const { readEnv } = require('../src/config/env');
const { connectDatabase, closeDatabase } = require('../src/config/db');
const { ObjectId } = require('mongoose').Types;
const models = [
  require('../src/models/cliente.model'),
  require('../src/models/tipo-habitacion.model'),
  require('../src/models/habitacion.model'),
  require('../src/models/reservacion.model'),
  require('../src/models/pago.model')
];

async function migrateLegacyReservationFields(db) {
  const reservations = db.collection('reservaciones');
  const payments = db.collection('pagos');
  for await (const reservation of reservations.find({ $or: [{ clave_reserva: { $exists: true } }, { pagos: { $exists: true } }] })) {
    for (const [index, legacyPayment] of (reservation.pagos || []).entries()) {
      // Una reejecución debe reutilizar el ID de los pagos legados que no tenían uno.
      const legacyId = legacyPayment.pago_id ?? new ObjectId(createHash('sha256')
        .update(`${reservation._id}:${index}`)
        .digest('hex')
        .slice(0, 24));
      const payment = {
        _id: legacyId,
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
    const existing = new Set((await db.listCollections({}, { nameOnly: true }).toArray()).map((item) => item.name));
    for (const Model of models) {
      const name = Model.collection.name;
      if (existing.has(name)) {
        await db.command({ collMod: name, validator: {}, validationLevel: 'off' });
      } else {
        await Model.createCollection();
      }
    }
    if (existing.has('reservaciones')) {
      const reservationCollection = db.collection('reservaciones');
      const legacyIndex = (await reservationCollection.indexes()).find((index) => index.name === 'uq_reservaciones_clave');
      if (legacyIndex) await reservationCollection.dropIndex(legacyIndex.name);
    }
    await migrateLegacyReservationFields(db);
    for (const Model of models) await Model.syncIndexes();
  } finally { await closeDatabase(); }
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
