const { sendJson, sendCreated } = require('./common');

function tiposHabitacionController(catalogos) {
  return {
    /** GET /api/tipos-habitacion, sin cuerpo. 200 con los tipos activos. todos=1 incluye inactivos. */
    async list(req, res) { return sendJson(res, await catalogos.listTypes(req.query.todos === '1')); },

    /** GET /api/tipos-habitacion/:id, sin cuerpo. 200 con el tipo o 404. */
    async get(req, res) { return sendJson(res, await catalogos.getType(req.params.id)); },

    /** POST /api/tipos-habitacion, nombre, descripción, capacidad y tarifa. 201 con Location. */
    async create(req, res) {
      const { insertedId } = await catalogos.createType(req.body);
      const type = await catalogos.getType(insertedId);
      return sendCreated(res, type, `/api/tipos-habitacion/${insertedId}`);
    },

    /** PUT /api/tipos-habitacion/:id, datos del tipo y activo opcional. 200, 400 o 404. */
    async update(req, res) { return sendJson(res, await catalogos.updateType(req.params.id, req.body)); },

    /** DELETE /api/tipos-habitacion/:id, sin cuerpo. 200 al eliminar, 404 o 409 IN_USE. */
    async remove(req, res) {
      await catalogos.deleteType(req.params.id);
      return sendJson(res, { _id: req.params.id, deleted: true });
    }
  };
}

module.exports = { tiposHabitacionController };
