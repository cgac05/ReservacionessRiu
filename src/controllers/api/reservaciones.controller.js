const { reservationFilters } = require('../../lib/reservation-filters');
const { sendJson, sendCreated } = require('./common');

/**
 * Construye los manejadores JSON del recurso reservaciones.
 * @param {Object} reservaciones Servicio de reservaciones.
 * @param {Function} disponibilidad Consulta de disponibilidad.
 * @returns {Object} Manejadores de Express.
 */
function reservacionesController(reservaciones, disponibilidad) {
  return {
    /**
     * GET /api/disponibilidad, sin cuerpo, fechas desde/hasta y tipo_id opcional. 200 o 400.
     * @param {import('express').Request} req Petición con los parámetros, filtros o cuerpo de la operación.
     * @param {import('express').Response} res Respuesta JSON de Express.
     * @returns {Promise<import('express').Response>} Respuesta HTTP de la operación.
     * @throws {AppError} Si el servicio rechaza la operación.
     */
    async available(req, res) { return sendJson(res, await disponibilidad(req.query)); },

    /**
     * GET /api/reservaciones, sin cuerpo, filtros y página opcionales. 200 con el listado paginado.
     * @param {import('express').Request} req Petición con los parámetros, filtros o cuerpo de la operación.
     * @param {import('express').Response} res Respuesta JSON de Express.
     * @returns {Promise<import('express').Response>} Respuesta HTTP de la operación.
     * @throws {AppError} Si el servicio rechaza la operación.
     */
    async list(req, res) { return sendJson(res, await reservaciones.list(reservationFilters(req.query))); },

    /**
     * POST /api/reservaciones, cliente, fechas, habitaciones y abono opcional. 201 con Location.
     * @param {import('express').Request} req Petición con los parámetros, filtros o cuerpo de la operación.
     * @param {import('express').Response} res Respuesta JSON de Express.
     * @returns {Promise<import('express').Response>} Respuesta HTTP de la operación.
     * @throws {AppError} Si el servicio rechaza la operación.
     */
    async create(req, res) {
      const reservation = await reservaciones.create(req.body);
      return sendCreated(res, reservation, `/api/reservaciones/${reservation._id}`);
    },

    /**
     * GET /api/reservaciones/:id, sin cuerpo. 200 con las relaciones pobladas o 404.
     * @param {import('express').Request} req Petición con los parámetros, filtros o cuerpo de la operación.
     * @param {import('express').Response} res Respuesta JSON de Express.
     * @returns {Promise<import('express').Response>} Respuesta HTTP de la operación.
     * @throws {AppError} Si el servicio rechaza la operación.
     */
    async get(req, res) { return sendJson(res, await reservaciones.getDetail(req.params.id)); },

    /**
     * GET /api/reservaciones/:id/cliente, sin cuerpo. 200 con la ficha del huésped o 404.
     * @param {import('express').Request} req Petición con los parámetros, filtros o cuerpo de la operación.
     * @param {import('express').Response} res Respuesta JSON de Express.
     * @returns {Promise<import('express').Response>} Respuesta HTTP de la operación.
     * @throws {AppError} Si el servicio rechaza la operación.
     */
    async getClient(req, res) { return sendJson(res, await reservaciones.clientFor(req.params.id)); },

    /**
     * PUT /api/reservaciones/:id, fechas y estado. 200, 400, 404 o 409.
     * @param {import('express').Request} req Petición con los parámetros, filtros o cuerpo de la operación.
     * @param {import('express').Response} res Respuesta JSON de Express.
     * @returns {Promise<import('express').Response>} Respuesta HTTP de la operación.
     * @throws {AppError} Si el servicio rechaza la operación.
     */
    async update(req, res) {
      const reservation = await reservaciones.update(req.params.id, req.body);
      return sendJson(res, reservation);
    },

    /**
     * DELETE /api/reservaciones/:id, sin cuerpo. 200 con cancelación, penalización y reembolso.
     * @param {import('express').Request} req Petición con los parámetros, filtros o cuerpo de la operación.
     * @param {import('express').Response} res Respuesta JSON de Express.
     * @returns {Promise<import('express').Response>} Respuesta HTTP de la operación.
     * @throws {AppError} Si el servicio rechaza la operación.
     */
    async cancel(req, res) {
      const reservation = await reservaciones.cancel(req.params.id);
      return sendJson(res, reservation);
    },

    /**
     * GET /api/reservaciones/:id/cancelacion, sin cuerpo. 200 con la vista previa, 404 o 409.
     * @param {import('express').Request} req Petición con los parámetros, filtros o cuerpo de la operación.
     * @param {import('express').Response} res Respuesta JSON de Express.
     * @returns {Promise<import('express').Response>} Respuesta HTTP de la operación.
     * @throws {AppError} Si el servicio rechaza la operación.
     */
    async preview(req, res) { return sendJson(res, await reservaciones.previewCancellation(req.params.id)); }
  };
}

module.exports = { reservacionesController };
