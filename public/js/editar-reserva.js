(() => {
  const form = document.getElementById('editar-reserva-form');
  function preview() {
    const {fecha_entrada: start, fecha_salida: end, estado} = form.elements;
    const nights = (end.valueAsNumber - start.valueAsNumber) / 86400000;
    document.getElementById('preview').replaceChildren(nights > 0 ? estancia(start.value, end.value, nights) : 'Elige una salida posterior a la entrada.');
    for (const step of document.querySelectorAll('#cycle span')) {
      step.setAttribute('aria-current', step.textContent === estado.value ? 'step' : 'false');
    }
  }
  preview();
  form.addEventListener('input', preview);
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
    for (const key of ['total', 'pagado', 'saldo']) {
      document.getElementById('resumen-' + key).textContent = '$' + reservation[key];
    }
    preview();
    await notificarExito('Cambios guardados.');
  });
})();
