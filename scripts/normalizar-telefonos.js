require('dotenv').config();
const { readEnv } = require('../src/config/env');
const { connectDatabase, closeDatabase } = require('../src/config/db');
const { normalizePhone, isValidPhone, isValidCountryCode } = require('../src/lib/telefonos');

async function main() {
  const db = await connectDatabase(readEnv());
  try {
    const clients = db.collection('clientes');
    const cursor = clients.find({}, { projection: { telefono: 1, codigo_pais: 1 } });
    let operations = [];
    let updated = 0;
    let skipped = 0;
    async function flush() {
      if (!operations.length) return;
      await clients.bulkWrite(operations, { ordered: false });
      updated += operations.length;
      operations = [];
    }
    for await (const client of cursor) {
      if (!client.telefono) { skipped += 1; continue; }
      let digits = normalizePhone(client.telefono);
      let countryCode = normalizePhone(client.codigo_pais);
      if (!isValidCountryCode(countryCode)) countryCode = '52';
      if (digits.length > 10 && digits.startsWith(countryCode)) digits = digits.slice(countryCode.length);
      if (!isValidPhone(digits)) { skipped += 1; continue; }
      if (digits === client.telefono && countryCode === client.codigo_pais) continue;
      operations.push({ updateOne: { filter: { _id: client._id }, update: { $set: { telefono: digits, codigo_pais: countryCode } } } });
      if (operations.length >= 500) await flush();
    }
    await flush();
    process.stdout.write(`Teléfonos actualizados a dígitos planos: ${updated}; clientes sin teléfono o con número que requiere revisión: ${skipped}.\n`);
  } finally { await closeDatabase(); }
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
