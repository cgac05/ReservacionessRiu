const { sendJson, sendCreated } = require('./common');

function pagosController(pagos) {
  return {
    /** GET /api/reservaciones/:id/pagos, sin cuerpo. 200 con los pagos ordenados o 404. */
    async list(req, res) {
      const reservation = await pagos.get(req.params.id);
      return sendJson(res, reservation.pagos);
    },

    /** GET /api/reservaciones/:id/pagos/:pagoId, sin cuerpo. 200 con el pago o 404. */
    async get(req, res) { return sendJson(res, await pagos.getPayment(req.params.id, req.params.pagoId)); },

    /** POST /api/reservaciones/:id/pagos, monto, método y referencia opcional. 201 con Location o 302. */
    async create(req, res) {
      const payment = await pagos.register(req.params.id, req.body);
      return sendCreated(req, res, payment, `/api/reservaciones/${req.params.id}/pagos/${payment._id}`, '/reservaciones');
    }
  };
}

module.exports = { pagosController };
