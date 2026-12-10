const { dateInputToday } = require('../lib/fechas');
const { allowedStates, reservationFilters } = require('../lib/reservation-filters');
const { formatPhone } = require('../lib/telefonos');

function pagesController({ catalogos, clientes, reservaciones, pagos }) {
  return {
    async home(req, res) { res.redirect('/reservaciones'); },
    async reservations(req, res) {
      const query = req.query;
      const filters = reservationFilters(query);
      const result = await reservaciones.list(filters);
      const types = await catalogos.listTypes();
      res.render('layouts/main', { title: 'Reservaciones', page: '../pages/reservaciones', ...result, types, query, selectedStates: filters.estados, allowedStates });
    },
    async newReservation(req, res) {
      res.render('layouts/main', { title: 'Nueva reservación', page: '../pages/nueva-reserva', types: await catalogos.listTypes(), today: dateInputToday() });
    },
    async rooms(req, res) {
      const [rooms, types] = await Promise.all([catalogos.listRooms(), catalogos.listTypes()]);
      res.render('layouts/main', { title: 'Habitaciones', page: '../pages/habitaciones', rooms, types });
    },
    async clients(req, res) {
      const found = req.query.email ? await clientes.findByEmail(req.query.email) : null;
      res.render('layouts/main', { title: 'Clientes', page: '../pages/clientes', clients: await clientes.list(), query: req.query, found, formatPhone });
    },
    async payment(req, res) {
      const reservation = await pagos.get(String(req.params.id || ''));
      res.render('layouts/main', { title: 'Registrar pago', page: '../pages/pago', reservation });
    },
    async editReservation(req, res) {
      const reservation = await reservaciones.getForEdit(String(req.params.id || ''));
      res.render('layouts/main', { title: 'Editar reservación', page: '../pages/editar-reserva', reservation });
    },
    async ticket(req, res) {
      const ticket = await reservaciones.getTicket(String(req.params.id || ''));
      res.render('layouts/main', { title: 'Ticket de reservación', page: '../pages/ticket', ...ticket, formatPhone });
    },
    async cancelReservation(req, res) {
      const preview = await reservaciones.previewCancellation(String(req.params.id || ''));
      res.render('layouts/main', { title: 'Confirmar cancelación', page: '../pages/cancelar-reserva', ...preview });
    }
  };
}

module.exports = { pagesController };
