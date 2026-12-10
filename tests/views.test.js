const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const ejs = require('ejs');

const layout = path.resolve(__dirname, '../views/layouts/main.ejs');
const reservation = {
  _id: '507f1f77bcf86cd799439011',
  cliente: { nombre: 'Ana', apellido: 'Prueba' },
  fecha_entrada: new Date('2026-12-20T00:00:00.000Z'),
  fecha_salida: new Date('2026-12-21T00:00:00.000Z'),
  noches: 1,
  estado: 'Pendiente',
  habitaciones: [],
  pagos: [],
  total: '0.00',
  pagado: '0.00',
  saldo: '0.00'
};

const views = [
  { title: 'Login', page: '../pages/login', showNavigation: false, error: false },
  { title: 'Reservaciones', page: '../pages/reservaciones', rows: [], types: [], query: {}, selectedStates: [], allowedStates: [], pagina: 1, paginas: 1, total: 0 },
  { title: 'Nueva', page: '../pages/nueva-reserva', clients: [], types: [], today: '2026-11-16' },
  { title: 'Habitaciones', page: '../pages/habitaciones', rooms: [], types: [] },
  { title: 'Clientes', page: '../pages/clientes', clients: [], query: {}, found: null },
  { title: 'Editar', page: '../pages/editar-reserva', reservation },
  { title: 'Cancelar', page: '../pages/cancelar-reserva', reservation, penaltyPercent: 25, refund: '0.00', penalty: '0.00' },
  { title: 'Pago', page: '../pages/pago', reservation },
  { title: 'Ticket', page: '../pages/ticket', reservation, payments: [], lines: [{ numero: '101', tipo_nombre: 'Estándar', precio_noche: '116.00', iva_porcentaje: 16, base: '100.00', iva: '16.00', total: '116.00' }], base: '100.00', iva: '16.00', total: '116.00' }
];

test('todas las páginas EJS se renderizan dentro del layout', async () => {
  const rendered = await Promise.all(views.map((locals) => ejs.renderFile(layout, { showNavigation: true, ...locals })));
  assert.equal(rendered.length, 9);
  assert.ok(rendered.every((html) => html.includes('<!doctype html>')));
  const scripts = [null, 'reservaciones', 'nueva-reserva', 'habitaciones', 'clientes', 'editar-reserva', 'reservaciones', 'pago', null];
  rendered.forEach((html, index) => {
    const expected = scripts[index] ? ['api', scripts[index]] : [];
    const actual = [...html.matchAll(/src="\/public\/js\/([\w-]+)\.js"/g)].map((match) => match[1]);
    assert.deepEqual(actual, expected, views[index].title);
  });
  assert.doesNotMatch(rendered[0], /class="main-sidebar"/);
  const newReservation = rendered[2];
  assert.match(newReservation, /id="reservation-validation-message"[^>]*role="alert"/);
  assert.match(newReservation, /min="2026-11-16"/);
});
