const { dateInputToday } = require('../lib/fechas');
const { allowedStates, reservationFilters } = require('../lib/reservation-filters');
const { formatPhone } = require('../lib/telefonos');

/**
 * Crea los controladores de páginas EJS.
 * @param {Object} services Servicios de catálogos, reservaciones y pagos.
 * @returns {Object} Manejadores asíncronos de Express.
 */
function pagesController({ catalogos, reservaciones, pagos }) {
  return {
    /**
     * Redirige a la lista de reservaciones.
     * @param {import('express').Request} req Petición con parámetros o filtros de la pantalla.
     * @param {import('express').Response} res Respuesta de Express.
     * @returns {Promise<void>} Renderiza o redirige al terminar.
     */
    async home(req, res) { res.redirect('/reservaciones'); },
    /**
     * Renderiza el listado con los filtros de la petición.
     * @param {import('express').Request} req Petición con parámetros o filtros de la pantalla.
     * @param {import('express').Response} res Respuesta de Express.
     * @returns {Promise<void>} Renderiza o redirige al terminar.
     * @throws {AppError} Si el servicio rechaza la consulta.
     */
    async reservations(req, res) {
      const query = req.query;
      const filters = reservationFilters(query);
      const types = await catalogos.listTypes();
      res.render('layouts/main', { title: 'Reservaciones', page: '../pages/reservaciones', pagina: filters.pagina, types, query, selectedStates: filters.estados, allowedStates });
    },
    /**
     * Renderiza el formulario de alta con los tipos activos y la fecha mínima.
     * @param {import('express').Request} req Petición con parámetros o filtros de la pantalla.
     * @param {import('express').Response} res Respuesta de Express.
     * @returns {Promise<void>} Renderiza o redirige al terminar.
     * @throws {AppError} Si el servicio rechaza la consulta.
     */
    async newReservation(req, res) {
      res.render('layouts/main', { title: 'Nueva reservación', page: '../pages/nueva-reserva', types: await catalogos.listTypes(), today: dateInputToday() });
    },
    /**
     * Renderiza la pantalla de tipos y habitaciones.
     * @param {import('express').Request} req Petición con parámetros o filtros de la pantalla.
     * @param {import('express').Response} res Respuesta de Express.
     * @returns {Promise<void>} Renderiza o redirige al terminar.
     */
    async rooms(req, res) {
      res.render('layouts/main', { title: 'Habitaciones', page: '../pages/habitaciones' });
    },
    /**
     * Renderiza la pantalla de clientes con la búsqueda inicial.
     * @param {import('express').Request} req Petición con parámetros o filtros de la pantalla.
     * @param {import('express').Response} res Respuesta de Express.
     * @returns {Promise<void>} Renderiza o redirige al terminar.
     */
    async clients(req, res) {
      res.render('layouts/main', { title: 'Clientes', page: '../pages/clientes', query: req.query });
    },
    /**
     * Renderiza el formulario de abono y el historial de la reservación.
     * @param {import('express').Request} req Petición con parámetros o filtros de la pantalla.
     * @param {import('express').Response} res Respuesta de Express.
     * @returns {Promise<void>} Renderiza o redirige al terminar.
     * @throws {AppError} Si el servicio rechaza la consulta.
     */
    async payment(req, res) {
      const reservation = await pagos.get(String(req.params.id || ''));
      res.render('layouts/main', { title: 'Registrar pago', page: '../pages/pago', reservation });
    },
    /**
     * Renderiza los datos editables de una reservación.
     * @param {import('express').Request} req Petición con parámetros o filtros de la pantalla.
     * @param {import('express').Response} res Respuesta de Express.
     * @returns {Promise<void>} Renderiza o redirige al terminar.
     * @throws {AppError} Si el servicio rechaza la consulta.
     */
    async editReservation(req, res) {
      const reservation = await reservaciones.getForEdit(String(req.params.id || ''));
      res.render('layouts/main', { title: 'Editar reservación', page: '../pages/editar-reserva', reservation });
    },
    /**
     * Renderiza el ticket con importes y pagos.
     * @param {import('express').Request} req Petición con parámetros o filtros de la pantalla.
     * @param {import('express').Response} res Respuesta de Express.
     * @returns {Promise<void>} Renderiza o redirige al terminar.
     * @throws {AppError} Si el servicio rechaza la consulta.
     */
    async ticket(req, res) {
      const ticket = await reservaciones.getTicket(String(req.params.id || ''));
      res.render('layouts/main', { title: 'Ticket de reservación', page: '../pages/ticket', ...ticket, formatPhone });
    },
    /**
     * Renderiza la vista previa de penalización y reembolso.
     * @param {import('express').Request} req Petición con parámetros o filtros de la pantalla.
     * @param {import('express').Response} res Respuesta de Express.
     * @returns {Promise<void>} Renderiza o redirige al terminar.
     * @throws {AppError} Si el servicio rechaza la consulta.
     */
    async cancelReservation(req, res) {
      const preview = await reservaciones.previewCancellation(String(req.params.id || ''));
      res.render('layouts/main', { title: 'Confirmar cancelación', page: '../pages/cancelar-reserva', ...preview });
    }
  };
}

module.exports = { pagesController };
