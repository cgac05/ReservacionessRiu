const { createHash } = require('node:crypto');
const { Types: { ObjectId } } = require('mongoose');
const { readEnv } = require('../src/config/env');
const { connectDatabase, closeDatabase } = require('../src/config/db');
const Cliente = require('../src/models/cliente.model');
const TipoHabitacion = require('../src/models/tipo-habitacion.model');
const Habitacion = require('../src/models/habitacion.model');
const Reservacion = require('../src/models/reservacion.model');
const Pago = require('../src/models/pago.model');
const { fromCents, decimalCents } = require('../src/lib/dinero');
const { reservationOverlapFilter, startOfToday } = require('../src/lib/fechas');
const { DAY_MS, calculateCancellation } = require('../src/lib/cancelacion');
const { IVA_PORCENTAJE } = require('../src/lib/impuestos');

const typeData = [
  { nombre: 'Demo Riu Estándar', descripcion: 'Habitación doble de demostración', capacidad: 2, precio_por_noche: '1800.00' },
  { nombre: 'Demo Riu Familiar', descripcion: 'Habitación para cuatro personas', capacidad: 4, precio_por_noche: '2500.00' },
  { nombre: 'Demo Riu Suite', descripcion: 'Suite de demostración', capacidad: 3, precio_por_noche: '3200.00' }
];
const clientNames = [
  ['Ana', 'Ríos'], ['Luis', 'Ortega'], ['Elena', 'Mora'], ['Diego', 'Reyes']
];
const stays = [
  { key: 'pendiente', estado: 'Pendiente', offset: 5, noches: 2, payment: 'none' },
  { key: 'confirmada', estado: 'Confirmada', offset: 10, noches: 3, payment: 'partial' },
  { key: 'finalizada', estado: 'Finalizada', offset: -10, noches: 2, payment: 'full' },
  { key: 'cancelada', estado: 'Cancelada', offset: 18, noches: 2, payment: 'partial' }
];

function demoId(key) {
  const hex = createHash('sha256').update(`reservaciones-riu:demo:v1:${key}`).digest('hex');
  return new ObjectId(hex.slice(0, 24));
}

async function ensureRecord(Model, filter, values) {
  const existing = await Model.findOne(filter).lean();
  if (existing) return existing;
  try {
    return (await Model.create(values)).toObject();
  } catch (error) {
    if (error.code === 11000) {
      const inserted = await Model.findOne(filter).lean();
      if (inserted) return inserted;
    }
    throw error;
  }
}

async function seedStay(spec, client, room, type, today) {
  const id = demoId(spec.key);
  const day = (offset) => new Date(today.getTime() + offset * DAY_MS);
  try {
    await Reservacion.db.transaction(async (session) => {
      if (await Reservacion.exists({ _id: id }).session(session)) return;

      const active = ['Pendiente', 'Confirmada'].includes(spec.estado);
      let offset = spec.offset;
      while (active) {
        const overlap = await Reservacion.exists({
          'habitaciones.habitacion_id': room._id, estado: { $in: ['Pendiente', 'Confirmada'] },
          ...reservationOverlapFilter(day(offset), day(offset + spec.noches))
        }).session(session);
        if (!overlap) break;
        offset += spec.noches;
      }

      const total = decimalCents(type.precio_por_noche) * BigInt(spec.noches);
      const paid = spec.payment === 'full' ? total : spec.payment === 'partial' ? total / 2n : 0n;
      const cancelled = spec.estado === 'Cancelada';
      const created = day(Math.min(0, offset - 20));
      const cancellation = cancelled ? calculateCancellation(paid, offset * DAY_MS) : null;

      await new Reservacion({
        _id: id, estado: spec.estado, fecha_reservacion: created, creada_en: created,
        fecha_entrada: day(offset), fecha_salida: day(offset + spec.noches), noches: spec.noches,
        cliente: { cliente_id: client._id, nombre: client.nombre, apellido: client.apellido, email: client.email,
          telefono: client.telefono, codigo_pais: client.codigo_pais },
        habitaciones: [{ habitacion_id: room._id, numero: room.numero, tipo_nombre: type.nombre,
          precio_noche: type.precio_por_noche, iva_porcentaje: IVA_PORCENTAJE }],
        total: fromCents(total), pagado: fromCents(paid), saldo: fromCents(cancelled ? 0n : total - paid),
        cancelacion: cancellation && {
          fecha_cancelacion: today, penalizacion_pct: cancellation.penaltyPercent,
          monto_penalizacion: fromCents(cancellation.penaltyCents), monto_reembolso: fromCents(cancellation.refundCents)
        },
        reembolsos: cancellation?.refundCents > 0n ? [{
          reembolso_id: demoId(`reembolso:${spec.key}`), fecha_reembolso: today, monto: fromCents(cancellation.refundCents)
        }] : []
      }).save({ session });

      if (paid > 0n) {
        await new Pago({
          _id: demoId(`pago:${spec.key}`), reservacion_id: id, fecha_pago: created,
          monto: fromCents(paid), metodo_pago: 'Tarjeta', referencia: 'Demostración Riu'
        }).save({ session });
      }
    });
  } catch (error) {
    // Otra ejecución puede haber confirmado la misma reservación mientras esta transacción corría.
    if (error.code === 11000 && await Reservacion.exists({ _id: id })) return;
    throw error;
  }
}

async function main() {
  try {
    await connectDatabase(readEnv());
    const types = await Promise.all(typeData.map((type) => ensureRecord(TipoHabitacion, { nombre: type.nombre }, type)));
    const rooms = await Promise.all(Array.from({ length: 6 }, (_, index) => {
      const type = types[Math.floor(index / 2)];
      const numero = `DRIU-${101 + index}`;
      return ensureRecord(Habitacion, { numero }, {
        numero, piso: Math.floor(index / 2) + 1, tipo: { tipo_id: type._id, nombre: type.nombre }
      });
    }));
    const clients = await Promise.all(clientNames.map(([nombre, apellido], index) => {
      const email = `demo.riu.${index + 1}@example.test`;
      return ensureRecord(Cliente, { email }, {
        nombre, apellido, email, codigo_pais: '1', telefono: `202555010${index}`
      });
    }));
    const today = startOfToday();
    for (const [index, stay] of stays.entries()) {
      const room = rooms[index];
      const type = types.find((item) => item._id.equals(room.tipo.tipo_id));
      if (!type) throw new Error(`La habitación de demo ${room.numero} ya está asociada a un tipo ajeno al seed.`);
      await seedStay(stay, clients[index], room, type, today);
    }
    console.log('Datos de demostración listos. Los registros existentes se conservaron.');
  } finally {
    await closeDatabase();
  }
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
