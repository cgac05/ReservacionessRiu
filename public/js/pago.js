(() => {
  const form = document.getElementById('pago-form');
  if (!form) return;
  const base = '/api/reservaciones/' + encodeURIComponent(document.getElementById('pago-reserva').dataset.id);
  manejarFormulario(form, async (values) => {
    await api('POST', base + '/pagos', values);
    form.reset();
    let reservation;
    try {
      reservation = await api('GET', base);
    } catch {
      form.hidden = true;
      await notificarExito('Pago registrado.');
      throw new Error('El pago se guardó. Vuelve a abrir esta pantalla para consultar el saldo actualizado.');
    }
    const balance = Number(reservation.saldo);
    form.elements.monto.max = reservation.saldo;
    form.hidden = balance <= 0 || !['Pendiente', 'Confirmada'].includes(reservation.estado);
    document.getElementById('pago-sin-saldo').hidden = balance > 0;
    document.getElementById('pago-resumen').textContent = 'Total: $' + reservation.total + ' · Pagado: $' + reservation.pagado + ' · Saldo: $' + reservation.saldo;
    pintarTabla(document.getElementById('pago-lista'), reservation.pagos.map((payment) => [
      payment.fecha_pago.slice(0, 10), payment.metodo_pago, payment.referencia || '—', '$' + payment.monto
    ]), 4, 'No hay pagos registrados.');
    await notificarExito('Pago registrado.');
  });
})();
