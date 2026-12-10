const { sendJson, sendCreated } = require('./common');

function clientesController(clientes) {
  return {
    /** GET /api/clientes, sin cuerpo y con q/sort opcionales. 200 con contactos. */
    async list(req, res) { return sendJson(res, await clientes.list(req.query)); },

    /** GET /api/clientes/buscar, sin cuerpo. 200 con el cliente y su historial o client: null. */
    async search(req, res) {
      const result = await clientes.findForReservation(req.query.telefono, req.query.codigo_pais);
      if (!result) return sendJson(res, { client: null });
      const { client, reservationCount, reservations } = result;
      const { _id, nombre, apellido, email, codigo_pais, telefono } = client;
      return sendJson(res, {
        client: { _id, nombre, apellido, email, codigo_pais, telefono },
        reservationCount,
        reservations: reservations.map((reservation) => ({
          _id: reservation._id,
          entrada: reservation.fecha_entrada.toISOString().slice(0, 10),
          salida: reservation.fecha_salida.toISOString().slice(0, 10),
          estado: reservation.estado,
          total: reservation.total,
          pagado: reservation.pagado
        }))
      });
    },

    /** GET /api/clientes/:id, sin cuerpo. 200 con el cliente y hasta cinco reservas, o 404. */
    async get(req, res) { return sendJson(res, await clientes.getDetail(req.params.id)); },

    /** POST /api/clientes, contacto del huésped. 201 con client y Location, o 302 para formulario. */
    async create(req, res) {
      const client = await clientes.create(req.body);
      const name = encodeURIComponent(`${client.nombre} ${client.apellido}`);
      return sendCreated(req, res, { client }, `/api/clientes/${client._id}`, `/clientes?creado=${name}`);
    },

    /** PUT /api/clientes/:id, contacto editable. 200 con client actualizado, 400 o 404. */
    async update(req, res) {
      return sendJson(res, { client: await clientes.updateClient(req.params.id, req.body) });
    },

    /** DELETE /api/clientes/:id, sin cuerpo. 200 al eliminar, 404 o 409 IN_USE. */
    async remove(req, res) {
      await clientes.deleteClient(req.params.id);
      return sendJson(res, { _id: req.params.id, deleted: true });
    }
  };
}

module.exports = { clientesController };
