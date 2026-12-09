require('dotenv').config();
const { Decimal128 } = require('mongoose').Types;
const { readEnv } = require('../src/config/env');
const { connectDatabase, closeDatabase } = require('../src/config/db');

async function main() {
  const db = await connectDatabase(readEnv());
  try {
    const typeValues = [
      { nombre: 'Estándar', descripcion: 'Habitación estándar', capacidad: 2, precio_por_noche: Decimal128.fromString('1800.00'), activo: true },
      { nombre: 'Suite', descripcion: 'Suite familiar', capacidad: 4, precio_por_noche: Decimal128.fromString('3200.00'), activo: true }
    ];
    for (const type of typeValues) await db.collection('tipos_habitacion').updateOne({ nombre: type.nombre }, { $setOnInsert: type }, { upsert: true });
    const types = await db.collection('tipos_habitacion').find({ nombre: { $in: ['Estándar', 'Suite'] } }).toArray();
    for (const [index, type] of types.entries()) {
      const room = { numero: index ? '204' : '101', piso: index ? 2 : 1, estado: 'Disponible', tipo: { tipo_id: type._id, nombre: type.nombre } };
      await db.collection('habitaciones').updateOne({ numero: room.numero }, { $setOnInsert: room }, { upsert: true });
    }
    const client = { nombre: 'Cliente', apellido: 'Demo', email: 'cliente.demo@example.com', codigo_pais: null, telefono: null, fecha_registro: new Date() };
    await db.collection('clientes').updateOne({ email: client.email }, { $setOnInsert: client }, { upsert: true });
  } finally { await closeDatabase(); }
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
