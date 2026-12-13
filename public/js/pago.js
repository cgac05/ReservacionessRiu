(() => {
  const form = document.getElementById('pago-form');
  if (!form) return;
  const base = '/api/reservaciones/' + encodeURIComponent(document.getElementById('pago-reserva').dataset.id);
  const table = document.getElementById('pago-lista');

  async function actualizar() {
    pintarCargando(table, 4);
    let reservation;
    try {
      reservation = await api('GET', base);
    } catch {
      form.hidden = true;
      pintarError(table, 4, actualizar);
      throw new Error('El pago se guardó. Reintenta la consulta para ver el saldo actualizado.');
    }
    const balance = Number(reservation.saldo);
    form.elements.monto.max = reservation.saldo;
    form.hidden = balance <= 0 || !['Pendiente', 'Confirmada'].includes(reservation.estado);
    document.getElementById('pago-sin-saldo').hidden = balance > 0;
    for (const key of ['total', 'pagado', 'saldo']) {
      document.getElementById('resumen-' + key).textContent = '$' + reservation[key];
    }
    pintarTabla(table, reservation.pagos.map((payment) => [
      payment.fecha_pago.slice(0, 10), payment.metodo_pago, payment.referencia || '—', '$' + payment.monto
    ]), 4, 'No hay pagos registrados.');
  }

  manejarFormulario(form, async (values) => {
    await api('POST', base + '/pagos', values);
    form.reset();
    await notificarExito('Pago registrado.');
    await actualizar();
  });
})();
