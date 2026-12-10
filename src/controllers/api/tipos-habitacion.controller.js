const { sendJson, sendCreated } = require('./common');

/**
 * Construye los manejadores JSON del recurso tipos-habitacion.
 * @param {Object} catalogos Servicio de catálogos.
 * @returns {Object} Manejadores de Express.
 */
function tiposHabitacionController(catalogos) {
  return {
    /**
     * GET /api/tipos-habitacion, sin cuerpo. 200 con los tipos activos. todos=1 incluye inactivos.
     * @param {import('express').Request} req Petición con los parámetros, filtros o cuerpo de la operación.
     * @param {import('express').Response} res Respuesta JSON de Express.
     * @returns {Promise<import('express').Response>} Respuesta HTTP de la operación.
     * @throws {AppError} Si el servicio rechaza la operación.
     */
    async list(req, res) { return sendJson(res, await catalogos.listTypes(req.query.todos === '1')); },

    /**
     * GET /api/tipos-habitacion/:id, sin cuerpo. 200 con el tipo o 404.
     * @param {import('express').Request} req Petición con los parámetros, filtros o cuerpo de la operación.
     * @param {import('express').Response} res Respuesta JSON de Express.
     * @returns {Promise<import('express').Response>} Respuesta HTTP de la operación.
     * @throws {AppError} Si el servicio rechaza la operación.
     */
    async get(req, res) { return sendJson(res, await catalogos.getType(req.params.id)); },

    /**
     * POST /api/tipos-habitacion, nombre, descripción, capacidad y tarifa. 201 con Location.
     * @param {import('express').Request} req Petición con los parámetros, filtros o cuerpo de la operación.
     * @param {import('express').Response} res Respuesta JSON de Express.
     * @returns {Promise<import('express').Response>} Respuesta HTTP de la operación.
     * @throws {AppError} Si el servicio rechaza la operación.
     */
    async create(req, res) {
      const { insertedId } = await catalogos.createType(req.body);
      const type = await catalogos.getType(insertedId);
      return sendCreated(res, type, `/api/tipos-habitacion/${insertedId}`);
    },

    /**
     * PUT /api/tipos-habitacion/:id, datos del tipo y activo opcional. 200, 400 o 404.
     * @param {import('express').Request} req Petición con los parámetros, filtros o cuerpo de la operación.
     * @param {import('express').Response} res Respuesta JSON de Express.
     * @returns {Promise<import('express').Response>} Respuesta HTTP de la operación.
     * @throws {AppError} Si el servicio rechaza la operación.
     */
    async update(req, res) { return sendJson(res, await catalogos.updateType(req.params.id, req.body)); },

    /**
     * DELETE /api/tipos-habitacion/:id, sin cuerpo. 200 al eliminar, 404 o 409 IN_USE.
     * @param {import('express').Request} req Petición con los parámetros, filtros o cuerpo de la operación.
     * @param {import('express').Response} res Respuesta JSON de Express.
     * @returns {Promise<import('express').Response>} Respuesta HTTP de la operación.
     * @throws {AppError} Si el servicio rechaza la operación.
     */
    async remove(req, res) {
      await catalogos.deleteType(req.params.id);
      return sendJson(res, { _id: req.params.id, deleted: true });
    }
  };
}

module.exports = { tiposHabitacionController };
