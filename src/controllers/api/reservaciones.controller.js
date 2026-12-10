const { reservationFilters } = require('../../lib/reservation-filters');
const { sendJson, sendCreated, sendUpdated } = require('./common');

function reservacionesController(reservaciones, disponibilidad) {
  return {
    /** GET /api/disponibilidad, sin cuerpo, fechas desde/hasta y tipo_id opcional. 200 o 400. */
    async available(req, res) { return sendJson(res, await disponibilidad(req.query)); },

    /** GET /api/reservaciones, sin cuerpo, filtros y página opcionales. 200 con el listado paginado. */
    async list(req, res) { return sendJson(res, await reservaciones.list(reservationFilters(req.query))); },

    /** POST /api/reservaciones, cliente, fechas, habitaciones y abono opcional. 201 con Location o 302. */
    async create(req, res) {
      const reservation = await reservaciones.create(req.body);
      const path = `/reservaciones/${reservation._id}`;
      return sendCreated(req, res, reservation, `/api${path}`, `${path}/ticket`);
    },

    /** GET /api/reservaciones/:id, sin cuerpo. 200 con las relaciones pobladas o 404. */
    async get(req, res) { return sendJson(res, await reservaciones.getDetail(req.params.id)); },

    /** GET /api/reservaciones/:id/cliente, sin cuerpo. 200 con la ficha del huésped o 404. */
    async getClient(req, res) { return sendJson(res, await reservaciones.clientFor(req.params.id)); },

    /** PUT /api/reservaciones/:id, fechas y estado. 200, 400, 404 o 409. POST legado admite 302. */
    async update(req, res) {
      const reservation = await reservaciones.update(req.params.id, req.body);
      return sendUpdated(req, res, reservation, `/reservaciones?actualizada=${reservation._id}`);
    },

    /** DELETE /api/reservaciones/:id, sin cuerpo. 200 con cancelación, penalización y reembolso. */
    async cancel(req, res) {
      const reservation = await reservaciones.cancel(req.params.id);
      return sendUpdated(req, res, reservation, `/reservaciones?cancelada=${reservation._id}`);
    },

    /** GET /api/reservaciones/:id/cancelacion, sin cuerpo. 200 con la vista previa, 404 o 409. */
    async preview(req, res) { return sendJson(res, await reservaciones.previewCancellation(req.params.id)); }
  };
}

module.exports = { reservacionesController };
