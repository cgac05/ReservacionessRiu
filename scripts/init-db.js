// Crea las colecciones y los índices definidos en los esquemas de Mongoose.
const { readEnv } = require('../src/config/env');
const { connectDatabase, closeDatabase } = require('../src/config/db');
const models = [
  require('../src/models/cliente.model'),
  require('../src/models/tipo-habitacion.model'),
  require('../src/models/habitacion.model'),
  require('../src/models/reservacion.model'),
  require('../src/models/pago.model')
];

async function main() {
  await connectDatabase(readEnv());
  try {
    for (const Model of models) {
      await Model.createCollection();
      await Model.syncIndexes();
      console.log(`Colección ${Model.collection.name} lista`);
    }
  } finally {
    await closeDatabase();
  }
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
