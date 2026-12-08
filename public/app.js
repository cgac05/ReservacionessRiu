(() => {
  function formatPhoneInput(value) {
    const digits = String(value || '').replace(/\D/g, '').slice(0, 10);
    if (digits.length <= 3) return digits;
    if (digits.length <= 6) return `${digits.slice(0, 3)} ${digits.slice(3)}`;
    return `${digits.slice(0, 3)} ${digits.slice(3, 6)} ${digits.slice(6)}`;
  }
  document.querySelectorAll('.phone-input').forEach((input) => input.addEventListener('input', () => {
    const cursor = input.selectionStart || 0;
    const digitsBeforeCursor = input.value.slice(0, cursor).replace(/\D/g, '').length;
    input.value = formatPhoneInput(input.value);
    let position = 0;
    let digitsSeen = 0;
    while (position < input.value.length && digitsSeen < digitsBeforeCursor) {
      if (/\d/.test(input.value[position])) digitsSeen += 1;
      position += 1;
    }
    while (position < input.value.length && !/\d/.test(input.value[position])) position += 1;
    input.setSelectionRange(position, position);
  }));
})();

(() => {
  const searchForm = document.getElementById('client-search-form');
  if (!searchForm) return;

  const phoneInput = document.getElementById('buscar-telefono');
  const countryInput = document.getElementById('buscar-codigo-pais');
  const registrationCountry = document.getElementById('nuevo-codigo-pais');
  const searchMessage = document.getElementById('client-search-message');
  const details = document.getElementById('client-details');
  const registration = document.getElementById('client-registration');
  const selectedClient = document.getElementById('cliente_id');
  const reservationMessage = document.getElementById('selected-guest-message');
  const cardHeader = document.getElementById('guest-card-header');
  const reservationValidationMessage = document.getElementById('reservation-validation-message');

  function formatLocalPhone(value) {
    const digits = String(value || '').replace(/\D/g, '').slice(0, 10);
    if (digits.length <= 3) return digits;
    if (digits.length <= 6) return `${digits.slice(0, 3)} ${digits.slice(3)}`;
    return `${digits.slice(0, 3)} ${digits.slice(3, 6)} ${digits.slice(6)}`;
  }

  countryInput.addEventListener('change', () => { document.getElementById('search-dial-code').textContent = countryInput.value; });
  registrationCountry.addEventListener('change', () => { document.getElementById('registration-dial-code').textContent = registrationCountry.value; });

  function showClient(client, count = 0, history = []) {
    if (reservationValidationMessage) {
      reservationValidationMessage.textContent = '';
      reservationValidationMessage.hidden = true;
    }
    selectedClient.value = client._id;
    reservationMessage.textContent = `Huésped seleccionado: ${client.nombre} ${client.apellido}.`;
    document.getElementById('guest-name').textContent = `${client.nombre} ${client.apellido}`;
    document.getElementById('guest-status').textContent = count > 5 ? 'Huésped frecuente' : 'Cliente registrado';
    document.getElementById('guest-email').textContent = client.email || 'Sin correo';
    document.getElementById('guest-phone').textContent = client.telefono ? `+${client.codigo_pais} ${formatLocalPhone(client.telefono)}` : 'Sin teléfono';
    document.getElementById('guest-reservation-count').textContent = String(count);
    cardHeader.classList.toggle('guest-header-loyal', count > 5);
    cardHeader.classList.toggle('bg-gray', count <= 5);
    const historyList = document.getElementById('guest-history');
    historyList.replaceChildren();
    if (!history.length) {
      const empty = document.createElement('li');
      empty.textContent = 'No tiene reservaciones anteriores.';
      historyList.append(empty);
    } else {
      for (const item of history) {
        const entry = document.createElement('li');
        const link = document.createElement('a');
        link.href = `/reservaciones/${encodeURIComponent(item._id)}/ticket`;
        link.textContent = item._id;
        entry.append(link, document.createTextNode(` · ${item.entrada} a ${item.salida} · ${item.estado} · $${item.total}`));
        historyList.append(entry);
      }
    }
    details.hidden = false;
    registration.hidden = true;
    searchMessage.textContent = '';
  }

  function clearSelectedClient() {
    if (!selectedClient.value) return;
    selectedClient.value = '';
    details.hidden = true;
    reservationMessage.textContent = 'Vuelve a buscar y seleccionar al huésped para continuar.';
    cardHeader.classList.remove('guest-header-loyal');
    cardHeader.classList.add('bg-gray');
  }

  phoneInput.addEventListener('input', clearSelectedClient);
  countryInput.addEventListener('change', clearSelectedClient);

  searchForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    selectedClient.value = '';
    details.hidden = true;
    registration.hidden = true;
    searchMessage.textContent = 'Buscando huésped…';
    try {
      const query = new URLSearchParams({ telefono: phoneInput.value, codigo_pais: countryInput.value });
      const response = await fetch(`/api/clientes/buscar?${query}`, { headers: { Accept: 'application/json' } });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error?.message || 'No se pudo buscar el huésped.');
      if (!result.client) {
        searchMessage.textContent = 'No encontramos ese teléfono. Puedes registrar el huésped aquí.';
        document.getElementById('nuevo-telefono').value = phoneInput.value;
        registrationCountry.value = countryInput.value;
        document.getElementById('registration-dial-code').textContent = registrationCountry.value;
        registration.hidden = false;
        document.getElementById('nuevo-nombre').focus();
        return;
      }
      showClient(result.client, result.reservationCount, result.reservations);
    } catch (error) {
      searchMessage.textContent = error.message;
    }
  });

  document.getElementById('change-guest').addEventListener('click', () => {
    selectedClient.value = '';
    details.hidden = true;
    registration.hidden = true;
    document.getElementById('guest-name').textContent = 'Buscar huésped';
    document.getElementById('guest-status').textContent = 'Consulta por número de teléfono';
    cardHeader.classList.remove('guest-header-loyal');
    cardHeader.classList.add('bg-gray');
    reservationMessage.textContent = 'Busca y selecciona un huésped en la ficha para continuar.';
    phoneInput.focus();
  });

  const clientForm = document.getElementById('client-form');
  const clientMessage = document.getElementById('client-message');
  const createButton = document.getElementById('create-client');
  clientForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    createButton.disabled = true;
    clientMessage.textContent = 'Registrando huésped…';
    try {
      const response = await fetch('/api/clientes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(Object.fromEntries(new FormData(clientForm)))
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error?.message || 'No se pudo registrar el huésped.');
      countryInput.value = result.client.codigo_pais || '52';
      document.getElementById('search-dial-code').textContent = countryInput.value;
      phoneInput.value = formatLocalPhone(result.client.telefono);
      showClient(result.client);
      clientForm.reset();
      document.getElementById('registration-dial-code').textContent = registrationCountry.value;
      searchMessage.textContent = 'Huésped registrado y seleccionado para esta reservación.';
    } catch (error) {
      clientMessage.textContent = error.message;
    } finally {
      createButton.disabled = false;
    }
  });
})();

(() => {
  const checkbox = document.getElementById('enable-initial-payment');
  if (!checkbox) return;
  const fields = document.getElementById('initial-payment-fields');
  const amount = document.getElementById('monto_inicial');
  const method = document.getElementById('metodo_pago_inicial');
  checkbox.addEventListener('change', () => {
    fields.hidden = !checkbox.checked;
    amount.disabled = !checkbox.checked;
    amount.required = checkbox.checked;
    method.disabled = !checkbox.checked;
    method.required = checkbox.checked;
    document.getElementById('referencia_inicial').disabled = !checkbox.checked;
  });
})();

(() => {
  const button = document.getElementById('check-availability');
  if (!button) return;
  const form = document.getElementById('reservation-form');
  const start = document.getElementById('fecha_entrada');
  const end = document.getElementById('fecha_salida');
  const type = document.getElementById('tipo_id');
  const list = document.getElementById('available-rooms');
  const message = document.getElementById('availability-message');
  const validationMessage = document.getElementById('reservation-validation-message');
  function showValidationMessage(text) {
    validationMessage.textContent = text;
    validationMessage.hidden = false;
    validationMessage.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
  function clearValidationMessage() {
    validationMessage.textContent = '';
    validationMessage.hidden = true;
  }
  button.addEventListener('click', async () => {
    list.replaceChildren();
    message.textContent = 'Consultando disponibilidad…';
    const query = new URLSearchParams({ desde: start.value, hasta: end.value });
    if (type.value) query.set('tipo_id', type.value);
    try {
      const response = await fetch(`/api/disponibilidad?${query}`);
      const result = await response.json();
      if (!response.ok) throw new Error(result.error?.message || 'No se pudo consultar disponibilidad');
      if (!result.length) { message.textContent = 'No hay habitaciones disponibles para esas fechas.'; return; }
      message.textContent = `${result.length} habitación(es) disponible(s).`;
      for (const room of result) {
        const label = document.createElement('label');
        label.className = 'room-option';
        const checkbox = document.createElement('input');
        checkbox.type = 'checkbox'; checkbox.name = 'habitaciones'; checkbox.value = room._id;
        label.append(checkbox, document.createTextNode(` Habitación ${room.numero} · ${room.tipo.nombre}`));
        list.append(label);
      }
    } catch (error) { message.textContent = error.message; }
  });
  form.addEventListener('submit', (event) => {
    clearValidationMessage();
    if (!document.getElementById('cliente_id').value) {
      event.preventDefault();
      showValidationMessage('Falta seleccionar al huésped. Búscalo por teléfono en la ficha de la izquierda; si no tiene registro, créalo ahí y selecciónalo antes de continuar.');
      phoneInput.focus({ preventScroll: true });
      return;
    }
    if (!form.querySelector('input[name="habitaciones"]:checked')) {
      event.preventDefault();
      showValidationMessage('Falta seleccionar una habitación. Consulta disponibilidad y marca al menos una habitación antes de registrar la reservación.');
      message.textContent = 'Consulta y selecciona al menos una habitación.';
    }
  });
})();
