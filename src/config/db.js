const mongoose = require('mongoose');

// Las colecciones y los índices se crean con npm run db:init.
mongoose.set('autoCreate', false);
mongoose.set('autoIndex', false);

let conexion;

// Conecta una sola vez y reutiliza la conexión; si falla, el siguiente intento vuelve a probar.
function connectDatabase({ mongoUri, dbName }) {
  conexion ??= mongoose.connect(mongoUri, { dbName, serverSelectionTimeoutMS: 10000 })
    .catch((error) => { conexion = undefined; throw error; });
  return conexion;
}

async function closeDatabase() {
  await mongoose.disconnect();
  conexion = undefined;
}

module.exports = { connectDatabase, closeDatabase };
