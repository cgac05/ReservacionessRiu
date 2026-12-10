const Pago = require('../models/pago.model');
const { operation } = require('./common');

/**
 * Construye el acceso a la colección de pagos mediante Mongoose.
 * @returns {Object} Operaciones asíncronas de inserción, consulta y eliminación compensatoria.
 * @throws {AppError} Las operaciones traducen errores de persistencia.
 */
function createPagosRepository() {
  return {
    /**
     * Crea un pago con su esquema.
     * @param {Object} payment Datos del abono.
     * @returns {Promise<*>} Resultado con insertedId.
     * @throws {AppError} Si falla la operación de persistencia.
     */
    insert: (payment) => operation('insertPayment', async () => {
      const { _id } = await Pago.create(payment);
      return { insertedId: _id };
    }),
    /**
     * Elimina un pago de una operación compensada.
     * @param {string|Object} id Identificador del pago.
     * @returns {Promise<*>} Resultado de eliminación.
     * @throws {AppError} Si falla la operación de persistencia.
     */
    deleteById: (id) => operation('deletePayment', () => Pago.deleteOne({ _id: id })),
    /**
     * Busca el pago si pertenece a la reservación.
     * @param {string|Object} reservationId Identificador de la reservación.
     * @param {string|Object} id Identificador del pago.
     * @returns {Promise<*>} Documento plano o null.
     * @throws {AppError} Si falla la operación de persistencia.
     */
    findByReservationAndId: (reservationId, id) => operation('findReservationPayment', () => Pago.findOne({
      _id: id, reservacion_id: reservationId
    }).lean()),
    /**
     * Lista los abonos de una reservación por fecha ascendente.
     * @param {string|Object} reservationId Identificador de la reservación.
     * @returns {Promise<*>} Documentos planos ordenados.
     * @throws {AppError} Si falla la operación de persistencia.
     */
    byReservation: (reservationId) => operation('listReservationPayments', () => Pago.find({ reservacion_id: reservationId }).sort({ fecha_pago: 1 }).lean())
  };
}

module.exports = { createPagosRepository };
