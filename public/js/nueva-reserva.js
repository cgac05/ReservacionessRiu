(() => {
  const byId = (id) => document.getElementById(id);
  const search = byId('client-search-form');
  const registration = byId('client-form');
  const form = byId('reservation-form');
  const country = byId('buscar-codigo-pais');
  const phone = byId('buscar-telefono');
  const searchMessage = byId('client-search-message');
  const clientId = byId('cliente_id');
  const guestDetails = byId('client-details');
  const guestRegistration = byId('client-registration');
  const guestHeader = byId('guest-card-header');
  const selectedGuest = byId('selected-guest-message');
  const start = byId('fecha_entrada');
  const end = byId('fecha_salida');
  const type = byId('tipo_id');
  const list = byId('available-rooms');
  const message = byId('availability-message');
  const check = byId('check-availability');
  const initial = byId('enable-initial-payment');
  let availabilityRequest = 0;
  let searchRequest = 0;

  function clearGuest() {
    searchRequest++;
    clientId.value = '';
    guestDetails.hidden = true;
    guestRegistration.hidden = true;
    guestHeader.classList.remove('bg-green-lt');
    guestHeader.classList.add('bg-secondary-lt');
    byId('guest-avatar').textContent = '?';
    byId('guest-name').textContent = 'Buscar huésped';
    byId('guest-status').textContent = 'Consulta por número de teléfono';
    selectedGuest.textContent = 'Busca y selecciona un huésped en la ficha para continuar.';
    searchMessage.textContent = '';
  }

  function showClient(client, count = 0, history = []) {
    const name = client.nombre + ' ' + client.apellido;
    clientId.value = client._id;
    byId('guest-avatar').textContent = (client.nombre[0] + client.apellido[0]).toUpperCase();
    selectedGuest.textContent = 'Huésped seleccionado: ' + name;
    byId('guest-name').textContent = name;
    byId('guest-status').textContent = count > 5 ? 'Huésped frecuente' : 'Cliente registrado';
    byId('guest-email').textContent = client.email || 'Sin correo';
    byId('guest-phone').textContent = client.telefono ? '+' + (client.codigo_pais || '52') + ' ' + formatPhoneInput(client.telefono) : 'Sin teléfono';
    byId('guest-reservation-count').textContent = count;
    guestHeader.classList.toggle('bg-green-lt', count > 5);
    guestHeader.classList.toggle('bg-secondary-lt', count <= 5);
    const historyList = byId('guest-history');
    historyList.replaceChildren();
    for (const item of history) {
      const entry = document.createElement('li');
      const link = document.createElement('a');
      link.href = '/reservaciones/' + encodeURIComponent(item._id) + '/ticket';
      link.textContent = item._id;
      entry.append(link, document.createTextNode(' · ' + item.entrada + ' a ' + item.salida + ' · ' + item.estado + ' · $' + item.total));
      historyList.append(entry);
    }
    if (!history.length) {
      const entry = document.createElement('li');
      entry.textContent = 'No tiene reservaciones anteriores.';
      historyList.append(entry);
    }
    guestDetails.hidden = false;
    guestRegistration.hidden = true;
    searchMessage.textContent = '';
  }

  phone.addEventListener('input', clearGuest);
  country.addEventListener('change', () => {
    clearGuest();
    byId('search-dial-code').textContent = country.value;
  });
  byId('nuevo-codigo-pais').addEventListener('change', (event) => {
    byId('registration-dial-code').textContent = event.target.value;
  });
  byId('change-guest').addEventListener('click', () => { clearGuest(); phone.focus(); });

  manejarFormulario(search, async (values) => {
    clearGuest();
    const current = searchRequest;
    searchMessage.textContent = 'Buscando huésped…';
    try {
      const result = await api('GET', '/api/clientes/buscar?' + new URLSearchParams(values));
      if (current !== searchRequest) return;
      if (result.client) {
        showClient(result.client, result.reservationCount, result.reservations);
      } else {
        searchMessage.textContent = 'No encontramos ese teléfono. Puedes registrar al huésped aquí.';
        byId('nuevo-telefono').value = phone.value;
        byId('nuevo-codigo-pais').value = country.value;
        byId('registration-dial-code').textContent = country.value;
        guestRegistration.hidden = false;
        byId('nuevo-nombre').focus();
      }
    } catch (error) {
      if (current === searchRequest) {
        searchMessage.textContent = '';
        throw error;
      }
    }
  });

  manejarFormulario(registration, async (values) => {
    const current = searchRequest;
    const { client } = await api('POST', '/api/clientes', values);
    registration.reset();
    if (current === searchRequest) {
      country.value = client.codigo_pais || '52';
      byId('search-dial-code').textContent = country.value;
      byId('registration-dial-code').textContent = byId('nuevo-codigo-pais').value;
      phone.value = formatPhoneInput(client.telefono);
      showClient(client);
    }
    await notificarExito('Huésped registrado.');
  });

  function initialPaymentFields() {
    byId('initial-payment-fields').hidden = !initial.checked;
    for (const field of ['monto_inicial', 'metodo_pago_inicial', 'referencia_inicial']) {
      byId(field).disabled = !initial.checked;
      byId(field).required = initial.checked && field !== 'referencia_inicial';
    }
    byId('estado-nueva-reserva').textContent = initial.checked ? 'Confirmada con abono inicial' : 'Pendiente';
  }
  initial.addEventListener('change', initialPaymentFields);

  for (const field of [start, end, type]) field.addEventListener('change', () => {
    availabilityRequest++;
    list.replaceChildren();
    message.textContent = 'Consulta la disponibilidad con los filtros nuevos.';
  });

  list.addEventListener('change', () => {
    const count = list.querySelectorAll(':checked').length;
    for (const input of list.querySelectorAll('input')) input.disabled = !input.checked && count >= 10;
    message.textContent = count + ' de 10 habitaciones seleccionadas.';
  });

  check.addEventListener('click', async () => {
    if (!start.reportValidity() || !end.reportValidity()) return;
    const request = ++availabilityRequest;
    list.replaceChildren();
    message.textContent = 'Consultando disponibilidad…';
    const query = new URLSearchParams({ desde: start.value, hasta: end.value });
    if (type.value) query.set('tipo_id', type.value);
    try {
      const rooms = await api('GET', '/api/disponibilidad?' + query);
      if (request !== availabilityRequest) return;
      message.textContent = rooms.length ? rooms.length + ' habitación(es) disponible(s).' : 'No hay habitaciones disponibles.';
      for (const room of rooms) {
        const label = document.createElement('label');
        label.className = 'form-selectgroup-item';
        const input = document.createElement('input');
        input.type = 'checkbox';
        input.name = 'habitaciones';
        input.value = room._id;
        input.className = 'form-selectgroup-input';
        const tile = document.createElement('span');
        tile.className = 'form-selectgroup-label p-3';
        tile.textContent = ' Habitación ' + room.numero + ' · ' + room.tipo.nombre;
        label.append(input, tile);
        list.append(label);
      }
    } catch (error) {
      if (request !== availabilityRequest) return;
      message.textContent = '';
      await notificarError(error);
    }
  });

  manejarFormulario(form, async (values) => {
    const warning = byId('reservation-validation-message');
    warning.hidden = true;
    const rooms = new FormData(form).getAll('habitaciones');
    const problem = !clientId.value ? 'Selecciona un huésped.' : !rooms.length ? 'Consulta y selecciona al menos una habitación.' : '';
    if (problem) {
      warning.textContent = problem;
      warning.hidden = false;
      if (!clientId.value) phone.focus();
      else check.focus();
      throw new Error(problem);
    }
    const reservation = await api('POST', '/api/reservaciones', { ...values, habitaciones: rooms });
    form.reset();
    initialPaymentFields();
    clearGuest();
    list.replaceChildren();
    await notificarExito('Reservación registrada.');
    window.location.assign('/reservaciones/' + encodeURIComponent(reservation._id) + '/ticket');
  });
})();
