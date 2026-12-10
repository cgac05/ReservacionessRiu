const { sendJson, sendCreated } = require('./common');

/**
 * Construye los manejadores JSON del recurso pagos.
 * @param {Object} pagos Servicio de pagos.
 * @returns {Object} Manejadores de Express.
 */
function pagosController(pagos) {
  return {
    /**
     * GET /api/reservaciones/:id/pagos, sin cuerpo. 200 con los pagos ordenados o 404.
     * @param {import('express').Request} req Petición con los parámetros, filtros o cuerpo de la operación.
     * @param {import('express').Response} res Respuesta JSON de Express.
     * @returns {Promise<import('express').Response>} Respuesta HTTP de la operación.
     * @throws {AppError} Si el servicio rechaza la operación.
     */
    async list(req, res) {
      const reservation = await pagos.get(req.params.id);
      return sendJson(res, reservation.pagos);
    },

    /**
     * GET /api/reservaciones/:id/pagos/:pagoId, sin cuerpo. 200 con el pago o 404.
     * @param {import('express').Request} req Petición con los parámetros, filtros o cuerpo de la operación.
     * @param {import('express').Response} res Respuesta JSON de Express.
     * @returns {Promise<import('express').Response>} Respuesta HTTP de la operación.
     * @throws {AppError} Si el servicio rechaza la operación.
     */
    async get(req, res) { return sendJson(res, await pagos.getPayment(req.params.id, req.params.pagoId)); },

    /**
     * POST /api/reservaciones/:id/pagos, monto, método y referencia opcional. 201 con Location.
     * @param {import('express').Request} req Petición con los parámetros, filtros o cuerpo de la operación.
     * @param {import('express').Response} res Respuesta JSON de Express.
     * @returns {Promise<import('express').Response>} Respuesta HTTP de la operación.
     * @throws {AppError} Si el servicio rechaza la operación.
     */
    async create(req, res) {
      const payment = await pagos.register(req.params.id, req.body);
      return sendCreated(res, payment, `/api/reservaciones/${req.params.id}/pagos/${payment._id}`);
    }
  };
}

module.exports = { pagosController };
