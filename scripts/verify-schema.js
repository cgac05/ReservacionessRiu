require('dotenv').config();
const { readEnv } = require('../src/config/env');
const { connectDatabase, closeDatabase } = require('../src/config/db');

async function main() {
  const db = await connectDatabase(readEnv());
  try {
    let rejected = false;
    try {
      await db.collection('clientes').insertOne({
        nombre: 'Prueba', apellido: 'Inválida', email: 'correo-inválido', fecha_registro: new Date()
      });
    } catch (error) {
      if (error.code !== 121) throw error;
      rejected = true;
    }
    if (!rejected) throw new Error('MongoDB aceptó un cliente que incumple el $jsonSchema');
    process.stdout.write('El validador de clientes rechazó correctamente el documento inválido.\n');
  } finally { await closeDatabase(); }
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
