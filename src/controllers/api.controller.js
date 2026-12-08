function apiController({ catalogos, clientes, disponibilidad, reservaciones, pagos }) {
  return {
    async createType(req, res) { await catalogos.createType(req.body); res.redirect('/habitaciones'); },
    async createRoom(req, res) { await catalogos.createRoom(req.body); res.redirect('/habitaciones'); },
    async createClient(req, res) {
      const client = await clientes.create(req.body);
      if (req.is('application/json')) return res.status(201).json({ client: { ...client, _id: client._id.toString() } });
      return res.redirect(`/clientes?creado=${encodeURIComponent(`${client.nombre} ${client.apellido}`)}`);
    },
    async findClientByPhone(req, res) {
      const result = await clientes.findForReservation(req.query.telefono, req.query.codigo_pais);
      if (!result) return res.json({ client: null });
      const client = result.client;
      return res.json({
        client: { _id: client._id.toString(), nombre: client.nombre, apellido: client.apellido, email: client.email, codigo_pais: client.codigo_pais, telefono: client.telefono },
        reservationCount: result.reservationCount,
        reservations: result.reservations.map((reservation) => ({
          _id: reservation._id.toString(),
          entrada: reservation.fecha_entrada.toISOString().slice(0, 10),
          salida: reservation.fecha_salida.toISOString().slice(0, 10),
          estado: reservation.estado,
          total: reservation.total.toString(),
          pagado: reservation.pagado.toString()
        }))
      });
    },
    async available(req, res) { res.json(await disponibilidad(req.query)); },
    async createReservation(req, res) { const item = await reservaciones.create(req.body); res.redirect(`/reservaciones/${item._id.toString()}/ticket`); },
    async reservationClient(req, res) { res.json(await reservaciones.clientFor(String(req.params.id || ''))); },
    async registerPayment(req, res) { await pagos.register(String(req.params.id || ''), req.body); res.redirect('/reservaciones'); },
    async updateReservation(req, res) {
      const reservation = await reservaciones.update(String(req.params.id || ''), req.body);
      res.redirect(`/reservaciones?actualizada=${encodeURIComponent(reservation._id.toString())}`);
    },
    async cancelReservation(req, res) {
      const reservation = await reservaciones.cancel(String(req.params.id || ''));
      res.redirect(`/reservaciones?cancelada=${encodeURIComponent(reservation._id.toString())}`);
    }
  };
}

module.exports = { apiController };
