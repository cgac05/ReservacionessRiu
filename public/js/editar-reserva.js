(() => {
  const form = document.getElementById('editar-reserva-form');
  manejarFormulario(form, async (values) => {
    const reservation = await api('PUT', '/api/reservaciones/' + encodeURIComponent(form.dataset.id), values);
    form.reset();
    for (const key of ['fecha_entrada', 'fecha_salida']) {
      form.elements[key].defaultValue = reservation[key].slice(0, 10);
      form.elements[key].value = form.elements[key].defaultValue;
    }
    const states = [reservation.estado];
    if (reservation.estado === 'Pendiente' && Number(reservation.pagado) > 0) states.push('Confirmada');
    if (reservation.estado === 'Confirmada') states.push('Finalizada');
    form.elements.estado.replaceChildren(...states.map((state, index) => new Option(state, state, index === 0)));
    if (reservation.estado === 'Finalizada') form.querySelector('button[type=submit]').hidden = true;
    document.getElementById('edicion-resumen').textContent = 'Total: $' + reservation.total + ' · Pagado: $' + reservation.pagado + ' · Saldo: $' + reservation.saldo;
    await notificarExito('Reservación actualizada.');
  });
})();
