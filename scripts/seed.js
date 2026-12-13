// Carga datos de demostración. Si un registro ya existe, se conserva.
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

const tipos = [
  { nombre: 'Demo Riu Estándar', descripcion: 'Habitación doble de demostración', capacidad: 2, precio_por_noche: '1800.00' },
  { nombre: 'Demo Riu Familiar', descripcion: 'Habitación para cuatro personas', capacidad: 4, precio_por_noche: '2500.00' },
  { nombre: 'Demo Riu Suite', descripcion: 'Suite de demostración', capacidad: 3, precio_por_noche: '3200.00' }
];
const nombres = [['Ana', 'Ríos'], ['Luis', 'Ortega'], ['Elena', 'Mora'], ['Diego', 'Reyes']];
const estancias = [
  { clave: 'pendiente', estado: 'Pendiente', dias: 5, noches: 2, pago: 'ninguno' },
  { clave: 'confirmada', estado: 'Confirmada', dias: 10, noches: 3, pago: 'parcial' },
  { clave: 'finalizada', estado: 'Finalizada', dias: -10, noches: 2, pago: 'total' },
  { clave: 'cancelada', estado: 'Cancelada', dias: 18, noches: 2, pago: 'parcial' }
];

// Identificador fijo por clave para que volver a ejecutar el seed no duplique datos.
function idDemo(clave) {
  return new ObjectId(createHash('sha256').update(`reservaciones-riu:demo:v1:${clave}`).digest('hex').slice(0, 24));
}

async function buscarOCrear(Model, filtro, datos) {
  const existente = await Model.findOne(filtro).lean();
  if (existente) return existente;
  const guardado = await new Model(datos).save();
  return guardado.toObject();
}

async function crearEstancia(estancia, cliente, habitacion, tipo, hoy) {
  const id = idDemo(estancia.clave);
  const existente = await Reservacion.findById(id).lean();
  if (existente) return crearPagoDemo(estancia, existente);
  const dia = (n) => new Date(hoy.getTime() + n * DAY_MS);

  // Si la habitación ya está ocupada en esas fechas, recorre la estancia.
  let dias = estancia.dias;
  if (['Pendiente', 'Confirmada'].includes(estancia.estado)) {
    while (await Reservacion.exists({
      'habitaciones.habitacion_id': habitacion._id, estado: { $in: ['Pendiente', 'Confirmada'] },
      ...reservationOverlapFilter(dia(dias), dia(dias + estancia.noches))
    })) dias += estancia.noches;
  }

  const total = decimalCents(tipo.precio_por_noche) * BigInt(estancia.noches);
  const pagado = estancia.pago === 'total' ? total : estancia.pago === 'parcial' ? total / 2n : 0n;
  const cancelada = estancia.estado === 'Cancelada';
  const creada = dia(Math.min(0, dias - 20));
  const cancelacion = cancelada ? calculateCancellation(pagado, dias * DAY_MS) : null;

  const reservacion = await new Reservacion({
    _id: id, estado: estancia.estado, fecha_reservacion: creada, creada_en: creada,
    fecha_entrada: dia(dias), fecha_salida: dia(dias + estancia.noches), noches: estancia.noches,
    cliente: {
      cliente_id: cliente._id, nombre: cliente.nombre, apellido: cliente.apellido, email: cliente.email,
      telefono: cliente.telefono, codigo_pais: cliente.codigo_pais
    },
    habitaciones: [{
      habitacion_id: habitacion._id, numero: habitacion.numero, tipo_nombre: tipo.nombre,
      precio_noche: tipo.precio_por_noche, iva_porcentaje: IVA_PORCENTAJE
    }],
    total: fromCents(total), pagado: fromCents(pagado), saldo: fromCents(cancelada ? 0n : total - pagado),
    cancelacion: cancelacion && {
      fecha_cancelacion: hoy, penalizacion_pct: cancelacion.penaltyPercent,
      monto_penalizacion: fromCents(cancelacion.penaltyCents), monto_reembolso: fromCents(cancelacion.refundCents)
    },
    reembolsos: cancelacion?.refundCents > 0n
      ? [{ reembolso_id: idDemo(`reembolso:${estancia.clave}`), fecha_reembolso: hoy, monto: fromCents(cancelacion.refundCents) }]
      : []
  }).save();
  await crearPagoDemo(estancia, reservacion);
}

// Crea el abono de la estancia si tiene importe pagado y todavía no existe.
async function crearPagoDemo(estancia, reservacion) {
  const pagoId = idDemo(`pago:${estancia.clave}`);
  if (decimalCents(reservacion.pagado) === 0n || await Pago.exists({ _id: pagoId })) return;
  await new Pago({
    _id: pagoId, reservacion_id: reservacion._id, fecha_pago: reservacion.fecha_reservacion,
    monto: reservacion.pagado, metodo_pago: 'Tarjeta', referencia: 'Demostración Riu'
  }).save();
}

async function main() {
  try {
    await connectDatabase(readEnv());
    const tiposGuardados = [];
    for (const tipo of tipos) tiposGuardados.push(await buscarOCrear(TipoHabitacion, { nombre: tipo.nombre }, tipo));

    const habitaciones = [];
    for (let i = 0; i < 6; i++) {
      const tipo = tiposGuardados[Math.floor(i / 2)];
      const numero = `DRIU-${101 + i}`;
      habitaciones.push(await buscarOCrear(Habitacion, { numero }, {
        numero, piso: Math.floor(i / 2) + 1, tipo: { tipo_id: tipo._id, nombre: tipo.nombre }
      }));
    }

    const clientes = [];
    for (const [i, [nombre, apellido]] of nombres.entries()) {
      const email = `demo.riu.${i + 1}@example.test`;
      clientes.push(await buscarOCrear(Cliente, { email }, { nombre, apellido, email, codigo_pais: '1', telefono: `202555010${i}` }));
    }

    const hoy = startOfToday();
    for (const [i, estancia] of estancias.entries()) {
      const habitacion = habitaciones[i];
      const tipo = tiposGuardados.find((t) => t._id.equals(habitacion.tipo.tipo_id));
      if (!tipo) throw new Error(`La habitación de demo ${habitacion.numero} ya está asociada a un tipo ajeno al seed.`);
      await crearEstancia(estancia, clientes[i], habitacion, tipo, hoy);
    }
    console.log('Datos de demostración listos. Los registros existentes se conservaron.');
  } finally {
    await closeDatabase();
  }
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
