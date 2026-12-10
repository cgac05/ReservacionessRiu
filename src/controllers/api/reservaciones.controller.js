const { reservationFilters } = require('../../lib/reservation-filters');
const { sendJson, sendCreated } = require('./common');

function reservacionesController(reservaciones, disponibilidad) {
  return {
    /** GET /api/disponibilidad, sin cuerpo, fechas desde/hasta y tipo_id opcional. 200 o 400. */
    async available(req, res) { return sendJson(res, await disponibilidad(req.query)); },

    /** GET /api/reservaciones, sin cuerpo, filtros y página opcionales. 200 con el listado paginado. */
    async list(req, res) { return sendJson(res, await reservaciones.list(reservationFilters(req.query))); },

    /** POST /api/reservaciones, cliente, fechas, habitaciones y abono opcional. 201 con Location. */
    async create(req, res) {
      const reservation = await reservaciones.create(req.body);
      return sendCreated(res, reservation, `/api/reservaciones/${reservation._id}`);
    },

    /** GET /api/reservaciones/:id, sin cuerpo. 200 con las relaciones pobladas o 404. */
    async get(req, res) { return sendJson(res, await reservaciones.getDetail(req.params.id)); },

    /** GET /api/reservaciones/:id/cliente, sin cuerpo. 200 con la ficha del huésped o 404. */
    async getClient(req, res) { return sendJson(res, await reservaciones.clientFor(req.params.id)); },

    /** PUT /api/reservaciones/:id, fechas y estado. 200, 400, 404 o 409. */
    async update(req, res) {
      const reservation = await reservaciones.update(req.params.id, req.body);
      return sendJson(res, reservation);
    },

    /** DELETE /api/reservaciones/:id, sin cuerpo. 200 con cancelación, penalización y reembolso. */
    async cancel(req, res) {
      const reservation = await reservaciones.cancel(req.params.id);
      return sendJson(res, reservation);
    },

    /** GET /api/reservaciones/:id/cancelacion, sin cuerpo. 200 con la vista previa, 404 o 409. */
    async preview(req, res) { return sendJson(res, await reservaciones.previewCancellation(req.params.id)); }
  };
}

module.exports = { reservacionesController };
