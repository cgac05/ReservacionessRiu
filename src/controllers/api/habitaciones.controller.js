const { sendJson, sendCreated } = require('./common');

/**
 * Construye los manejadores JSON del recurso habitaciones.
 * @param {Object} catalogos Servicio de catálogos.
 * @returns {Object} Manejadores de Express.
 */
function habitacionesController(catalogos) {
  return {
    /**
     * GET /api/habitaciones, sin cuerpo y con tipo/estado/piso opcionales. 200 con tipos poblados.
     * @param {import('express').Request} req Petición con los parámetros, filtros o cuerpo de la operación.
     * @param {import('express').Response} res Respuesta JSON de Express.
     * @returns {Promise<import('express').Response>} Respuesta HTTP de la operación.
     * @throws {AppError} Si el servicio rechaza la operación.
     */
    async list(req, res) { return sendJson(res, await catalogos.listApiRooms(req.query)); },

    /**
     * GET /api/habitaciones/:id, sin cuerpo. 200 con la habitación o 404.
     * @param {import('express').Request} req Petición con los parámetros, filtros o cuerpo de la operación.
     * @param {import('express').Response} res Respuesta JSON de Express.
     * @returns {Promise<import('express').Response>} Respuesta HTTP de la operación.
     * @throws {AppError} Si el servicio rechaza la operación.
     */
    async get(req, res) { return sendJson(res, await catalogos.getRoom(req.params.id)); },

    /**
     * POST /api/habitaciones, número, piso e ID de tipo. 201 con Location.
     * @param {import('express').Request} req Petición con los parámetros, filtros o cuerpo de la operación.
     * @param {import('express').Response} res Respuesta JSON de Express.
     * @returns {Promise<import('express').Response>} Respuesta HTTP de la operación.
     * @throws {AppError} Si el servicio rechaza la operación.
     */
    async create(req, res) {
      const { insertedId } = await catalogos.createRoom(req.body);
      const room = await catalogos.getRoom(insertedId);
      return sendCreated(res, room, `/api/habitaciones/${insertedId}`);
    },

    /**
     * PUT /api/habitaciones/:id, número, piso, tipo y estado opcional. 200, 400 o 404.
     * @param {import('express').Request} req Petición con los parámetros, filtros o cuerpo de la operación.
     * @param {import('express').Response} res Respuesta JSON de Express.
     * @returns {Promise<import('express').Response>} Respuesta HTTP de la operación.
     * @throws {AppError} Si el servicio rechaza la operación.
     */
    async update(req, res) { return sendJson(res, await catalogos.updateRoom(req.params.id, req.body)); },

    /**
     * DELETE /api/habitaciones/:id, sin cuerpo. 200 al eliminar, 404 o 409 IN_USE.
     * @param {import('express').Request} req Petición con los parámetros, filtros o cuerpo de la operación.
     * @param {import('express').Response} res Respuesta JSON de Express.
     * @returns {Promise<import('express').Response>} Respuesta HTTP de la operación.
     * @throws {AppError} Si el servicio rechaza la operación.
     */
    async remove(req, res) {
      await catalogos.deleteRoom(req.params.id);
      return sendJson(res, { _id: req.params.id, deleted: true });
    }
  };
}

module.exports = { habitacionesController };
