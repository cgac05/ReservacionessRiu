const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const { MemoryStore } = require('express-session');
const { Types: { ObjectId, Decimal128 }, Error: { CastError } } = require('mongoose');
const { createApp } = require('../src/app');
const { readEnv } = require('../src/config/env');
const { AppError } = require('../src/lib/errors');
const { TEST_USERNAME, TEST_PASSWORD } = require('../src/services/auth.service');

const id = new ObjectId('507f1f77bcf86cd799439011');
const missing = '507f1f77bcf86cd799439012';
const clientInput = { nombre: 'Ana', apellido: 'Ríos', email: 'ana@example.test' };
const client = { _id: id, ...clientInput };
const type = { _id: id, nombre: 'Doble', precio_por_noche: Decimal128.fromString('120.00') };
const room = { _id: id, numero: '101', piso: 0, tipo: { tipo_id: type } };
const payment = { _id: id, reservacion_id: id, monto: Decimal128.fromString('20.00'), fecha_pago: new Date('2027-01-01T00:00:00Z') };
const reservation = { _id: id, cliente: { cliente_id: client }, habitaciones: [{ habitacion_id: room }], pagos: [payment] };
const cancelled = {
  ...reservation, estado: 'Cancelada',
  cancelacion: { penalizacion_pct: 25, monto_penalizacion: Decimal128.fromString('5.00'), monto_reembolso: Decimal128.fromString('15.00') }
};

function fixture() {
  const config = readEnv({ MONGODB_URI: 'mongodb+srv://u:p@x.mongodb.net' });
  const services = {
    clientes: {
      list: async () => [client],
      findForReservation: async () => ({ client, reservationCount: 0, reservations: [] }),
      getDetail: async () => ({ client, reservationCount: 0, reservations: [] }),
      create: async () => client,
      updateClient: async (clientId, body) => ({ _id: clientId, ...body }),
      deleteClient: async () => ({ deletedCount: 1 })
    },
    catalogos: {
      listTypes: async () => [type],
      listApiRooms: async () => [room],
      getType: async () => type,
      getRoom: async () => room,
      createType: async () => ({ insertedId: id }),
      createRoom: async () => ({ insertedId: id, acknowledged: true }),
      updateType: async () => type,
      updateRoom: async () => room,
      deleteType: async () => ({ deletedCount: 1 }),
      deleteRoom: async () => ({ deletedCount: 1 })
    },
    disponibilidad: async () => [room],
    reservaciones: {
      list: async (filters) => ({ rows: [reservation], pagina: filters.pagina }),
      getDetail: async (reservationId) => {
        if (reservationId === missing) throw new AppError('No se encontró la reservación', 404, 'RESERVATION_NOT_FOUND');
        return reservation;
      },
      clientFor: async () => reservation.cliente,
      create: async () => reservation,
      update: async () => reservation,
      cancel: async () => cancelled,
      previewCancellation: async () => ({ penaltyPercent: 25, refund: cancelled.cancelacion.monto_reembolso })
    },
    pagos: {
      get: async () => reservation,
      getPayment: async () => payment,
      register: async () => payment
    }
  };
  return { agent: request.agent(createApp(config, services, { store: new MemoryStore() })), services };
}

async function login(agent) {
  await agent.post('/auth/login').type('form').send({ usuario: TEST_USERNAME, contrasena: TEST_PASSWORD })
    .expect(302).expect('Location', '/reservaciones');
}

test('la API exige sesión, incluidas las rutas que no existen', async () => {
  const { agent } = fixture();
  await agent.get('/api/clientes').expect(401).expect('Content-Type', /json/)
    .expect(({ body }) => assert.equal(body.error.code, 'UNAUTHENTICATED'));
  await agent.get('/api/desconocida').expect(401);
});

test('la entrada de Vercel comparte la conexión, reintenta y emite la cookie segura detrás del proxy', async (t) => {
  const config = readEnv({
    MONGODB_URI: 'mongodb+srv://u:p@x.mongodb.net',
    NODE_ENV: 'production',
    SESSION_SECRET: 'secreto-para-verificar-sesiones-de-prueba'
  });
  t.mock.method(require('../src/config/env'), 'readEnv', () => config);
  const db = require('../src/config/db');
  let attempts = 0;
  let connectStarted;
  let rejectConnection;
  const started = new Promise((resolve) => { connectStarted = resolve; });
  t.mock.method(db, 'connectDatabase', () => {
    attempts += 1;
    if (attempts > 1) return Promise.resolve();
    return new Promise((resolve, reject) => {
      rejectConnection = reject;
      connectStarted();
    });
  });
  const factory = require('../src/app');
  t.mock.method(factory, 'createApp', (config, services, options) => {
    return createApp(config, services, { ...options, store: new MemoryStore() });
  });
  const app = require('../index');
  assert.equal(attempts, 0);

  const first = request(app).get('/login').expect(500).then();
  await started;
  rejectConnection(new Error('Atlas no disponible'));
  await first;

  await Promise.all([request(app).get('/login').expect(200), request(app).get('/login').expect(200)]);
  const login = await request(app).post('/auth/login').set('X-Forwarded-Proto', 'https')
    .type('form').send({ usuario: TEST_USERNAME, contrasena: TEST_PASSWORD }).expect(302);
  assert.match(login.headers['set-cookie'][0], /; Secure(?:;|$)/i);
  assert.equal(attempts, 2);
});

test('clientes ofrece CRUD y conserva el contrato JSON de búsqueda y alta', async () => {
  const { agent, services } = fixture();
  services.clientes.list = async (query) => {
    assert.deepEqual(query, { q: 'Ana', sort: 'desc' });
    return [client];
  };
  await login(agent);
  await agent.get('/api/clientes').query({ q: 'Ana', sort: 'desc' }).expect(200);
  await agent.get('/api/clientes/buscar').query({ telefono: '6141234567', codigo_pais: '52' }).expect(200)
    .expect(({ body }) => assert.equal(body.client._id, String(id)));
  await agent.post('/api/clientes').send(clientInput).expect(201).expect('Location', '/api/clientes/' + id)
    .expect(({ body }) => assert.equal(body.client._id, String(id)));
  await agent.get('/api/clientes/' + id).expect(200).expect(({ body }) => assert.deepEqual(body.reservations, []));
  await agent.put('/api/clientes/' + id).send({ ...clientInput, nombre: 'María' }).expect(200)
    .expect(({ body }) => assert.equal(body.client.nombre, 'María'));
  await agent.delete('/api/clientes/' + id).expect(200).expect({ _id: String(id), deleted: true });
});

test('tipos y habitaciones ofrecen CRUD, filtros y BSON serializado', async () => {
  const { agent, services } = fixture();
  services.catalogos.listApiRooms = async (query) => {
    assert.deepEqual(query, { tipo: String(id), estado: 'Disponible', piso: '0' });
    return [room];
  };
  await login(agent);
  for (const [resource, body] of [
    ['tipos-habitacion', { nombre: 'Doble', capacidad: 2, precio_por_noche: '120.00' }],
    ['habitaciones', { numero: '101', piso: 0, tipo_id: String(id) }]
  ]) {
    const path = '/api/' + resource;
    await agent.post(path).send(body).expect(201).expect('Location', path + '/' + id);
    await agent.get(path + '/' + id).expect(200);
    await agent.put(path + '/' + id).send(body).expect(200);
    await agent.delete(path + '/' + id).expect(200);
  }
  await agent.get('/api/tipos-habitacion').expect(200)
    .expect(({ body }) => assert.equal(body[0].precio_por_noche, '120.00'));
  await agent.get('/api/habitaciones').query({ tipo: String(id), estado: 'Disponible', piso: 0 }).expect(200)
    .expect(({ body }) => assert.equal(body[0].tipo.tipo_id._id, String(id)));
});

test('reservaciones, disponibilidad y pagos exponen JSON y Location navegable', async () => {
  const { agent, services } = fixture();
  services.reservaciones.list = async (filters) => {
    assert.equal(filters.pagina, 2);
    assert.equal(filters.porPagina, 100);
    assert.deepEqual(filters.estados, ['Confirmada']);
    assert.equal(filters.desde.toISOString(), '2027-01-01T00:00:00.000Z');
    return { rows: [], pagina: 2 };
  };
  await login(agent);
  const root = '/api/reservaciones';
  const path = root + '/' + id;
  const dates = { fecha_entrada: '2027-01-01', fecha_salida: '2027-01-02' };
  await agent.get('/api/disponibilidad').query({ desde: dates.fecha_entrada, hasta: dates.fecha_salida }).expect(200);
  await agent.get(root).query({ desde: dates.fecha_entrada, pagina: 2, estado: ['Confirmada', 'Inválido'] }).expect(200);
  await agent.post(root).send({ ...dates, cliente_id: String(id), habitaciones: [String(id)] })
    .expect(201).expect('Location', path);
  await agent.get(path).expect(200).expect(({ body }) => {
    assert.equal(body.cliente.cliente_id._id, String(id));
    assert.equal(body.habitaciones[0].habitacion_id.tipo.tipo_id.precio_por_noche, '120.00');
    assert.equal(body.pagos[0].fecha_pago, '2027-01-01T00:00:00.000Z');
  });
  await agent.put(path).send({ ...dates, estado: 'Confirmada' }).expect(200);
  await agent.get(path + '/cancelacion').expect(200).expect({ penaltyPercent: 25, refund: '15.00' });
  await agent.delete(path).expect(200).expect(({ body }) => assert.equal(body.cancelacion.monto_reembolso, '15.00'));
  await agent.get(path + '/pagos').expect(200).expect(({ body }) => assert.equal(body[0].monto, '20.00'));
  const created = await agent.post(path + '/pagos').send({ monto: '20.00', metodo_pago: 'Efectivo' }).expect(201);
  assert.equal(created.headers.location, path + '/pagos/' + id);
  await agent.get(created.headers.location).expect(200).expect(({ body }) => assert.equal(body._id, String(id)));
});

test('la API rechaza cuerpos no válidos e identificadores antes de llamar al servicio', async () => {
  const { agent, services } = fixture();
  services.clientes.getDetail = () => assert.fail('No debe llamar al servicio con ID inválido');
  services.clientes.updateClient = () => assert.fail('No debe persistir un campo inesperado');
  await login(agent);
  const code = (expected) => ({ body }) => assert.equal(body.error.code, expected);
  await agent.get('/api/clientes/abc').expect(400).expect(code('INVALID_ID'));
  await agent.get('/api/reservaciones/' + id + '/pagos/abc').expect(400).expect(code('INVALID_ID'));
  await agent.put('/api/clientes/' + id).send({ nombre: 'Ana', fecha_registro: '2027-01-01' }).expect(400).expect(code('UNEXPECTED_FIELD'));
  await agent.post('/api/clientes').send([]).expect(400).expect(code('INVALID_BODY'));
  await agent.post('/api/clientes').type('json').send('{').expect(400).expect(code('INVALID_BODY'));
});

test('404 de recurso y ruta, 409 por referencias y error con detalles', async () => {
  const { agent, services } = fixture();
  services.clientes.deleteClient = async () => { throw new AppError('El cliente tiene reservaciones', 409, 'IN_USE'); };
  services.clientes.create = async () => { throw new AppError('Campo inválido', 400, 'VALIDATION_ERROR', { details: { email: 'Inválido' } }); };
  await login(agent);
  await agent.get('/api/reservaciones/' + missing).expect(404)
    .expect(({ body }) => assert.equal(body.error.code, 'RESERVATION_NOT_FOUND'));
  await agent.get('/api/desconocida').expect(404).expect(({ body }) => assert.equal(body.error.code, 'NOT_FOUND'));
  await agent.get('/ruta-desconocida').expect(404).expect('Content-Type', /html/);
  await agent.delete('/api/clientes/' + id).expect(409).expect(({ body }) => assert.equal(body.error.code, 'IN_USE'));
  await agent.post('/api/clientes').send(clientInput).expect(400).expect({
    error: { code: 'VALIDATION_ERROR', message: 'Campo inválido', details: { email: 'Inválido' } }
  });
});

test('el middleware traduce errores de Mongoose y oculta errores inesperados', async () => {
  const { agent, services } = fixture();
  await login(agent);
  services.clientes.list = async () => { throw new CastError('ObjectId', 'abc', '_id'); };
  await agent.get('/api/clientes').expect(400).expect(({ body }) => assert.equal(body.error.code, 'INVALID_ID'));
  services.clientes.list = async () => { throw new Error('detalle interno'); };
  await agent.get('/api/clientes').expect(500)
    .expect({ error: { code: 'INTERNAL_ERROR', message: 'Ocurrió un error interno.' } });
});

test('la API devuelve JSON y retira los POST de edición y cancelación', async () => {
  const { agent } = fixture();
  await login(agent);
  await agent.post('/api/clientes').type('form').set('Accept', 'text/html').send(clientInput)
    .expect(201).expect('Content-Type', /json/).expect('Location', '/api/clientes/' + id);
  const path = '/api/reservaciones/' + id;
  await agent.post(path).send({}).expect(404);
  await agent.post(path + '/cancelar').send({}).expect(404);
});
