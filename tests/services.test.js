const test = require('node:test');
const assert = require('node:assert/strict');
const { createClientesService } = require('../src/services/clientes.service');
const { createDisponibilidadService } = require('../src/services/disponibilidad.service');
const { reservationOverlapFilter } = require('../src/lib/fechas');
const { calculateCancellation, DAY_MS, WEEK_MS } = require('../src/lib/cancelacion');
const { validateTransition, validateEditedTotal } = require('../src/lib/estados-reservacion');
const { authenticate, TEST_USERNAME, TEST_PASSWORD } = require('../src/services/auth.service');
const { requireAuth } = require('../src/middleware/require-auth');
const { readEnv } = require('../src/config/env');
const { createApp } = require('../src/app');
const { ObjectId, Decimal128 } = require('mongoose').Types;
const { createReservacionesService } = require('../src/services/reservaciones.service');
const { clientesController } = require('../src/controllers/api/clientes.controller');
const { splitIncludedTax } = require('../src/lib/impuestos');
const { createClientesRepository } = require('../src/repositories/clientes.repository');
const { createPagosService } = require('../src/services/pagos.service');
const { createCatalogosService } = require('../src/services/catalogos.service');
const { createReservacionesRepository } = require('../src/repositories/reservaciones.repository');
const { operation } = require('../src/repositories/common');
const { AppError } = require('../src/lib/errors');
const { Error: { CastError } } = require('mongoose');
const Cliente = require('../src/models/cliente.model');
const TipoHabitacion = require('../src/models/tipo-habitacion.model');
const Habitacion = require('../src/models/habitacion.model');
const Reservacion = require('../src/models/reservacion.model');
const Pago = require('../src/models/pago.model');

const testUri = 'mongodb+srv://u:p@x.mongodb.net';

test('los servicios conservan el 409 cuando hay referencias que bloquean la eliminación', async () => {
  const blocked = async () => { throw new AppError('Hay referencias', 409, 'IN_USE'); };
  const catalog = createCatalogosService({ deleteType: blocked, deleteRoom: blocked });
  const clients = createClientesService({ delete: blocked });
  await assert.rejects(catalog.deleteType('id'), { status: 409, code: 'IN_USE' });
  await assert.rejects(catalog.deleteRoom('id'), { status: 409, code: 'IN_USE' });
  await assert.rejects(clients.deleteClient('id'), { status: 409, code: 'IN_USE' });
});

test('los servicios devuelven 404 al consultar o eliminar un recurso inexistente', async () => {
  const absent = async () => null;
  const deleted = async () => ({ deletedCount: 0 });
  const catalog = createCatalogosService({ findTypeById: absent, findRoomById: absent, deleteType: deleted, deleteRoom: deleted });
  const clients = createClientesService({ findById: absent, delete: deleted });
  await assert.rejects(catalog.getType('id'), { status: 404 });
  await assert.rejects(catalog.getRoom('id'), { status: 404 });
  await assert.rejects(clients.getClient('id'), { status: 404 });
  await assert.rejects(catalog.deleteType('id'), { status: 404 });
  await assert.rejects(catalog.deleteRoom('id'), { status: 404 });
  await assert.rejects(clients.deleteClient('id'), { status: 404 });
});

test('editar un cliente inválido devuelve 400 antes de persistir', async () => {
  const clients = createClientesService({ update: () => assert.fail('El cliente inválido no debe guardarse') });
  await assert.rejects(clients.updateClient('id', { nombre: 'Ana', apellido: 'Ríos', email: 'inválido' }), {
    status: 400, code: 'INVALID_EMAIL'
  });
});

test('operation traduce errores de validación, conversión y duplicados', async () => {
  await assert.rejects(operation('cliente', () => new Cliente({ email: 'inválido' }).validate()), {
    status: 400, code: 'VALIDATION_ERROR',
    details: { nombre: 'El nombre es obligatorio', apellido: 'El apellido es obligatorio', email: 'El correo electrónico no es válido' }
  });
  await assert.rejects(operation('id', () => { throw new CastError('ObjectId', 'inválido', '_id'); }), {
    status: 400, code: 'INVALID_ID'
  });
  await assert.rejects(operation('duplicado', () => Promise.reject(Object.assign(new Error(), { code: 11000 }))), {
    status: 409, code: 'DUPLICATE'
  });
});

test('la actualización de reservación valida la salida con la entrada nueva o la del filtro', async () => {
  const repository = createReservacionesRepository();
  const expected = {
    estado: 'Pendiente', fecha_entrada: new Date('2026-12-10Z'),
    fecha_salida: new Date('2026-12-11Z'), pagado: Decimal128.fromString('0.00')
  };
  for (const update of [
    { fecha_salida: new Date('2026-12-09Z') },
    { fecha_entrada: new Date('2026-12-12Z'), fecha_salida: new Date('2026-12-11Z') }
  ]) {
    await assert.rejects(repository.updateReservation(new ObjectId(), expected, update), {
      status: 400, code: 'VALIDATION_ERROR',
      details: { fecha_salida: 'La fecha de salida debe ser posterior a la fecha de entrada' }
    });
  }
});

test('clientes normaliza el correo antes de guardar', async () => {
  let saved;
  const service = createClientesService({ create: async (client) => { saved = client; return { insertedId: 'test-id' }; } });
  const created = await service.create({ nombre: ' Ana ', apellido: ' Ríos ', email: 'ANA@EXAMPLE.COM', telefono: '' });
  assert.equal(saved.nombre, 'Ana');
  assert.equal(saved.apellido, 'Ríos');
  assert.equal(saved.email, 'ana@example.com');
  assert.equal(saved.telefono, null);
  assert.equal(saved.codigo_pais, null);
  assert.equal(created._id, 'test-id');
});

test('busca clientes por teléfono normalizado y obtiene su historial reciente', async () => {
  let searchedPhone;
  const client = { _id: 'client-id', nombre: 'Ana', apellido: 'Ríos', email: 'ana@example.com' };
  const service = createClientesService({ findByPhone: async (phone, countryCode) => { searchedPhone = { phone, countryCode }; return client; } }, {
    historyByClient: async (clientId) => ({ count: 6, reservations: [{ _id: new ObjectId(), fecha_entrada: new Date(), fecha_salida: new Date(), estado: 'Pendiente', total: Decimal128.fromString('10.00') }] })
  });
  const result = await service.findForReservation('614 123 4567', '52');
  assert.deepEqual(searchedPhone, { phone: '6141234567', countryCode: '52' });
  assert.equal(result.reservationCount, 6);
  assert.equal(result.reservations.length, 1);
  await assert.rejects(service.findForReservation('123', '52'), { code: 'INVALID_PHONE' });
});

test('búsqueda encuentra el teléfono plano de un registro legado sin lada guardada', async (t) => {
  const queries = [];
  t.mock.method(Cliente, 'findOne', (query) => ({ lean: async () => {
    queries.push(query);
    return queries.length === 2 ? { _id: new ObjectId(), telefono: '6141234567', codigo_pais: null } : null;
  } }));
  const repository = createClientesRepository();
  const found = await repository.findByPhone('6141234567', '52');
  assert.equal(found.telefono, '6141234567');
  assert.deepEqual(queries[0], { telefono: '6141234567', codigo_pais: '52' });
  assert.deepEqual(queries[1], { telefono: '6141234567', $or: [{ codigo_pais: null }, { codigo_pais: '' }, { codigo_pais: { $exists: false } }] });
});

test('búsqueda soporta número legado almacenado como valor numérico', async (t) => {
  const queries = [];
  t.mock.method(Cliente, 'findOne', (query) => ({ lean: async () => {
    queries.push(query);
    const phone = query.$expr?.$eq[1].$literal;
    return Number.isInteger(phone) ? { _id: new ObjectId(), telefono: phone } : null;
  } }));
  const repository = createClientesRepository();
  const found = await repository.findByPhone('6141234567', '52');
  assert.equal(found.telefono, 6141234567);
  assert.deepEqual(queries[2].$expr, { $eq: ['$telefono', { $literal: 6141234567 }] });
});

test('guarda teléfono como dígitos planos y conserva la lada por separado', async () => {
  let stored;
  const service = createClientesService({ create: async (client) => { stored = client; return { insertedId: 'phone-id' }; } });
  await service.create({ nombre: 'Luis', apellido: 'López', email: 'luis@example.com', codigo_pais: '52', telefono: '(614) 123-4567' });
  assert.equal(stored.telefono, '6141234567');
  assert.equal(stored.codigo_pais, '52');
});

test('usa México como país predeterminado si un formulario abierto no envía la lada', async () => {
  let stored;
  const service = createClientesService({ create: async (client) => { stored = client; return { insertedId: 'legacy-form-id' }; } });
  await service.create({ nombre: 'Luis', apellido: 'López', email: 'luis@example.com', telefono: '614 123 4567' });
  assert.equal(stored.telefono, '6141234567');
  assert.equal(stored.codigo_pais, '52');
});

test('registra el pago en su colección y actualiza el resumen de la reservación', async () => {
  const reservationId = new ObjectId();
  let insertedPayment;
  let appliedToReservation;
  const service = createPagosService({
    findForPayment: async () => ({ _id: reservationId, estado: 'Pendiente', saldo: Decimal128.fromString('100.00') }),
    applyPayment: async (id, payment) => { appliedToReservation = { id, payment }; return { modifiedCount: 1 }; }
  }, { insert: async (payment) => { insertedPayment = payment; }, deleteById: async () => assert.fail('No debe compensar un pago exitoso') });
  const payment = await service.register(reservationId.toString(), { monto: '25.50', metodo_pago: 'Efectivo' });
  assert.equal(payment._id.toString(), insertedPayment._id.toString());
  assert.equal(insertedPayment.reservacion_id.toString(), reservationId.toString());
  assert.equal(insertedPayment.monto.toString(), '25.50');
  assert.equal(appliedToReservation.payment, insertedPayment);
});

test('el endpoint de cliente devuelve la ficha JSON para el alta dentro de la reservación', async () => {
  const controller = clientesController({ create: async () => ({ _id: new ObjectId('507f1f77bcf86cd799439011'), nombre: 'Ana', apellido: 'Ríos', email: 'ana@example.com', telefono: null }) });
  const response = {
    statusCode: 200, vary() {}, location() { return this; },
    status(code) { this.statusCode = code; return this; }, json(value) { this.body = value; return this; }
  };
  await controller.create({ body: {}, is: (type) => type === 'application/json' }, response);
  assert.equal(response.statusCode, 201);
  assert.equal(response.body.client._id, '507f1f77bcf86cd799439011');
  assert.equal(response.body.client.email, 'ana@example.com');
});

test('clientes rechaza correo inválido antes de persistir', async () => {
  const service = createClientesService({ create: async () => assert.fail('No debe persistir') });
  await assert.rejects(service.create({ nombre: 'Ana', apellido: 'Ríos', email: 'sin-arroba' }), { code: 'INVALID_EMAIL' });
});

test('disponibilidad envía fechas normalizadas a medianoche UTC', async () => {
  let received;
  const service = createDisponibilidadService({ findAvailableRooms: async (...args) => { received = args; return []; } });
  await service({ desde: '2026-12-20', hasta: '2026-12-23' });
  assert.equal(received[0].toISOString(), '2026-12-20T00:00:00.000Z');
  assert.equal(received[1].toISOString(), '2026-12-23T00:00:00.000Z');
});

test('disponibilidad rechaza rangos invertidos', async () => {
  const service = createDisponibilidadService({ findAvailableRooms: async () => assert.fail('No debe consultar') });
  await assert.rejects(service({ desde: '2026-12-23', hasta: '2026-12-20' }), { code: 'INVALID_RANGE' });
});

test('el filtro de traslape respeta intervalos contiguos y los seis casos de intersección', () => {
  const date = (day) => new Date(`2026-12-${String(day).padStart(2, '0')}T00:00:00.000Z`);
  const matches = (existingStart, existingEnd, queryStart, queryEnd) => {
    const filter = reservationOverlapFilter(date(queryStart), date(queryEnd));
    return existingStart < filter.fecha_entrada.$lt && existingEnd > filter.fecha_salida.$gt;
  };
  assert.equal(matches(date(1), date(3), 3, 5), false, 'sale el mismo día que inicia la consulta');
  assert.equal(matches(date(5), date(7), 3, 5), false, 'inicia el mismo día que termina la consulta');
  assert.equal(matches(date(2), date(8), 4, 6), true, 'consulta contenida en reserva');
  assert.equal(matches(date(4), date(6), 2, 8), true, 'reserva contenida en consulta');
  assert.equal(matches(date(2), date(5), 4, 7), true, 'traslape parcial al inicio');
  assert.equal(matches(date(5), date(8), 3, 6), true, 'traslape parcial al final');
});

test('login acepta solo las credenciales de demostración', () => {
  assert.equal(authenticate(TEST_USERNAME, TEST_PASSWORD), true);
  assert.equal(authenticate(TEST_USERNAME, 'incorrecta'), false);
  assert.equal(authenticate('otro', TEST_PASSWORD), false);
});

test('la configuración exige la URI de Atlas y conserva la base predeterminada', () => {
  assert.throws(() => readEnv({}), {
    message: 'Define MONGODB_URI en .env con la cadena mongodb+srv de Atlas'
  });
  const config = readEnv({ MONGODB_URI: testUri });
  assert.equal(config.mongoUri, testUri);
  assert.equal(config.dbName, 'reservaciones_riu');
  assert.ok(config.sessionSecret.length >= 32);
});

test('la aplicación ensambla sus repositorios y controladores al arrancar', () => {
  const app = createApp(readEnv({ MONGODB_URI: testUri }));
  assert.equal(typeof app, 'function');
});

test('configuración de producción exige un secreto de sesión', () => {
  assert.throws(() => readEnv({ MONGODB_URI: testUri, NODE_ENV: 'production' }), /SESSION_SECRET/);
  const config = readEnv({ MONGODB_URI: testUri, NODE_ENV: 'production', SESSION_SECRET: 'a-production-secret-with-at-least-32-bytes' });
  assert.equal(config.nodeEnv, 'production');
});

test('Cliente exige apellido y valida lada, correo y teléfono', () => {
  const error = new Cliente({ nombre: 'Ana', email: 'inválido', codigo_pais: '999', telefono: '123' }).validateSync();
  assert.equal(error.name, 'ValidationError');
  assert.equal(error.errors.apellido.kind, 'required');
  assert.equal(error.errors.codigo_pais.kind, 'enum');
  assert.equal(error.errors.email.kind, 'regexp');
  assert.equal(error.errors.telefono.kind, 'regexp');
  assert.equal(new Cliente({ nombre: 'Ana', apellido: 'López', email: 'ana@example.com' }).validateSync(), undefined);
});

test('TipoHabitacion exige nombre y una tarifa positiva', () => {
  const error = new TipoHabitacion({ capacidad: 2, precio_por_noche: '0.00' }).validateSync();
  assert.equal(error.errors.nombre.kind, 'required');
  assert.match(error.errors.precio_por_noche.message, /positivo/);
});

test('Habitacion exige número y tipo, y valida el estado', () => {
  const error = new Habitacion({ piso: 1, estado: 'Ocupada' }).validateSync();
  assert.equal(error.errors.numero.kind, 'required');
  assert.equal(error.errors['tipo.tipo_id'].kind, 'required');
  assert.equal(error.errors.estado.kind, 'enum');
});

test('Reservacion valida referencias, estado, teléfono y fechas', () => {
  const entrada = new Date('2026-12-10T00:00:00Z');
  const error = new Reservacion({
    cliente: { telefono: '123' },
    fecha_entrada: entrada,
    fecha_salida: entrada,
    estado: 'Ocupada',
    habitaciones: [],
    cancelacion: { penalizacion_pct: 10 }
  }).validateSync();
  assert.equal(error.errors['cliente.cliente_id'].kind, 'required');
  assert.equal(error.errors['cliente.telefono'].kind, 'regexp');
  assert.equal(error.errors.estado.kind, 'enum');
  assert.equal(error.errors['cancelacion.penalizacion_pct'].kind, 'enum');
  assert.match(error.errors.fecha_salida.message, /posterior/);
  assert.match(error.errors.habitaciones.message, /entre 1 y 10/);
});

test('Pago exige reservación y valida el método y el monto', () => {
  const error = new Pago({ monto: '-1.00', metodo_pago: 'Cheque' }).validateSync();
  assert.equal(error.errors.reservacion_id.kind, 'required');
  assert.equal(error.errors.metodo_pago.kind, 'enum');
  assert.match(error.errors.monto.message, /positivo/);
});

test('requireAuth protege páginas y endpoints de API', () => {
  let nextCalled = false;
  let redirected = '';
  const pageRes = { redirect: (url) => { redirected = url; } };
  requireAuth({ path: '/reservaciones' }, pageRes, () => { nextCalled = true; });
  assert.equal(redirected, '/login');
  assert.equal(nextCalled, false);

  let statusCode;
  let jsonBody;
  const apiRes = { status(code) { statusCode = code; return this; }, json(body) { jsonBody = body; } };
  requireAuth({ path: '/api/reservaciones' }, apiRes, () => { nextCalled = true; });
  assert.equal(statusCode, 401);
  assert.equal(jsonBody.error.code, 'UNAUTHENTICATED');
});

test('cancelación aplica 25% desde siete días y 50% entre 24 horas y siete días', () => {
  const paid = 10000n;
  assert.deepEqual(calculateCancellation(paid, WEEK_MS), { penaltyPercent: 25, refundCents: 7500n, penaltyCents: 2500n });
  assert.deepEqual(calculateCancellation(paid, WEEK_MS + DAY_MS), { penaltyPercent: 25, refundCents: 7500n, penaltyCents: 2500n });
  assert.deepEqual(calculateCancellation(paid, WEEK_MS - 1), { penaltyPercent: 50, refundCents: 5000n, penaltyCents: 5000n });
  assert.deepEqual(calculateCancellation(paid, DAY_MS), { penaltyPercent: 50, refundCents: 5000n, penaltyCents: 5000n });
  assert.deepEqual(calculateCancellation(paid, DAY_MS - 1), { penaltyPercent: 100, refundCents: 0n, penaltyCents: 10000n });
  assert.deepEqual(calculateCancellation(1n, WEEK_MS), { penaltyPercent: 25, refundCents: 1n, penaltyCents: 0n });
});

test('transiciones respetan pagos y fecha de salida', () => {
  const now = new Date('2026-12-20T00:00:00Z');
  assert.throws(() => validateTransition({ estado: 'Pendiente', pagado: Decimal128.fromString('0.00'), fecha_salida: now }, 'Confirmada', now), { code: 'PAYMENT_REQUIRED' });
  assert.doesNotThrow(() => validateTransition({ estado: 'Pendiente', pagado: Decimal128.fromString('1.00'), fecha_salida: now }, 'Confirmada', now));
  assert.throws(() => validateTransition({ estado: 'Confirmada', pagos: [], fecha_salida: new Date('2026-12-21T00:00:00Z') }, 'Finalizada', now), { code: 'STAY_NOT_FINISHED' });
  assert.doesNotThrow(() => validateTransition({ estado: 'Confirmada', pagos: [], fecha_salida: now }, 'Finalizada', now));
  assert.throws(() => validateTransition({ estado: 'Finalizada', pagos: [], fecha_salida: now }, 'Pendiente', now), { code: 'INVALID_TRANSITION' });
  assert.doesNotThrow(() => validateEditedTotal(10000n, 10000n));
  assert.throws(() => validateEditedTotal(9999n, 10000n), { code: 'TOTAL_BELOW_PAID' });
});

test('una reservación pendiente con abonos puede confirmarse desde el servicio', async () => {
  const roomId = new ObjectId();
  const reservation = {
    _id: new ObjectId(), estado: 'Pendiente',
    fecha_entrada: new Date('2027-01-10T00:00:00.000Z'), fecha_salida: new Date('2027-01-12T00:00:00.000Z'),
    habitaciones: [{ habitacion_id: roomId, precio_noche: Decimal128.fromString('100.00') }],
    reembolsos: [], total: Decimal128.fromString('200.00'), pagado: Decimal128.fromString('50.00'), saldo: Decimal128.fromString('150.00')
  };
  let persisted;
  const repository = {
    findForEdit: async () => reservation,
    updateReservation: async (_key, expected, update) => { persisted = { expected, update }; return { modifiedCount: 1 }; }
  };
  const service = createReservacionesService({ repository, clientsRepository: {}, paymentsRepository: { byReservation: async () => [] } });
  const updated = await service.update(reservation._id.toString(), {
    fecha_entrada: '2027-01-10', fecha_salida: '2027-01-12', estado: 'Confirmada'
  });
  assert.equal(updated.estado, 'Confirmada');
  assert.equal(persisted.expected.estado, 'Pendiente');
  assert.equal(persisted.update.estado, 'Confirmada');
});

test('una reservación nueva puede registrar un abono inicial y confirmarse en un solo documento', async () => {
  const clientId = new ObjectId();
  const roomId = new ObjectId();
  let inserted;
  const repository = {
    findRoomsForReservation: async () => [{ _id: roomId, numero: '101', tipo: { nombre: 'Estándar' }, _tipo: { precio_por_noche: Decimal128.fromString('100.00') } }],
    findOverlappingRoomIds: async () => [],
    insert: async (reservation) => { inserted = reservation; return { insertedId: new ObjectId('507f1f77bcf86cd799439012') }; },
    deleteById: async () => {}
  };
  let savedPayment;
  const paymentsRepository = { insert: async (payment) => { savedPayment = payment; } };
  const clientsRepository = { findById: async () => ({ _id: clientId, nombre: 'Ana', apellido: 'Ríos', email: 'ana@example.com' }) };
  const service = createReservacionesService({ repository, clientsRepository, paymentsRepository, now: () => new Date('2026-12-01T12:00:00.000Z') });
  const reservation = await service.create({
    cliente_id: clientId.toString(), fecha_entrada: '2027-01-10', fecha_salida: '2027-01-12', habitaciones: roomId.toString(),
    iniciar_pago: 'si', monto_inicial: '50.00', metodo_pago_inicial: 'Tarjeta', referencia_inicial: 'TEST-1'
  });
  assert.equal(reservation.estado, 'Confirmada');
  assert.equal(reservation._id.toString(), '507f1f77bcf86cd799439012');
  assert.equal('pagos' in reservation, false);
  assert.equal(savedPayment.reservacion_id.toString(), reservation._id.toString());
  assert.equal(savedPayment.monto.toString(), '50.00');
  assert.equal(reservation.habitaciones[0].iva_porcentaje, 16);
  assert.equal(reservation.pagado.toString(), '50.00');
  assert.equal(reservation.saldo.toString(), '150.00');
  assert.equal(inserted.pagado.toString(), '50.00');
  assert.equal(savedPayment.referencia, 'TEST-1');
});

test('rechaza una reservación nueva cuya entrada es anterior al día actual', async () => {
  const service = createReservacionesService({
    repository: {}, clientsRepository: {}, paymentsRepository: {},
    now: () => new Date('2026-12-10T12:00:00.000Z')
  });
  await assert.rejects(service.create({
    cliente_id: new ObjectId().toString(), fecha_entrada: '2026-12-09', fecha_salida: '2026-12-11', habitaciones: new ObjectId().toString()
  }), { code: 'CHECK_IN_IN_PAST' });
});

test('desglosa IVA incluido del total de habitación en centavos', () => {
  assert.deepEqual(splitIncludedTax(11600n, 16), { baseCents: 10000n, ivaCents: 1600n, grossCents: 11600n });
  assert.deepEqual(splitIncludedTax(10000n, 16), { baseCents: 8621n, ivaCents: 1379n, grossCents: 10000n });
});
