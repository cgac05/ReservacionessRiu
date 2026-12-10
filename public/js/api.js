async function api(method, url, body) {
  const headers = { Accept: 'application/json' };
  const options = { method, headers, credentials: 'same-origin' };
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    options.body = JSON.stringify(body);
  }
  const response = await fetch(url, options);
  const contentType = response.headers.get('Content-Type') || '';
  const data = contentType.includes('application/json') ? await response.json() : null;
  if (!response.ok || data?.error || data === null) {
    const error = new Error(data?.error?.message || 'No se pudo completar la solicitud.');
    error.code = data?.error?.code;
    error.details = data?.error?.details;
    throw error;
  }
  return data;
}

function notificar(msg, icon) {
  if (typeof window.swal === 'function') return window.swal({ text: msg, icon });
  const container = document.getElementById('notificaciones');
  return new Promise((resolve) => {
    const alert = document.createElement('div');
    alert.className = 'alert alert-' + (icon === 'error' ? 'danger' : 'success');
    alert.setAttribute('role', 'alert');
    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'close';
    close.setAttribute('aria-label', 'Cerrar aviso');
    close.textContent = '×';
    close.addEventListener('click', () => { alert.remove(); resolve(); });
    alert.append(close, document.createTextNode(msg));
    container.append(alert);
    if (icon === 'success') setTimeout(() => { alert.remove(); resolve(); }, 2500);
  });
}

function notificarExito(msg) { return notificar(msg, 'success'); }
function notificarError(err) { return notificar(err.message || String(err), 'error'); }

async function confirmarEliminacion() {
  const text = '¿Confirmas que quieres eliminar este registro?';
  if (typeof window.swal !== 'function') return window.confirm(text);
  return Boolean(await window.swal({
    text, icon: 'warning', dangerMode: true,
    buttons: { cancel: 'Volver', confirm: 'Eliminar' }
  }));
}

function limpiarErrores(form) {
  for (const text of form.querySelectorAll('[data-field-error]')) text.remove();
  for (const group of form.querySelectorAll('[data-invalid-group]')) {
    group.classList.remove('has-error');
    delete group.dataset.invalidGroup;
  }
  for (const field of form.querySelectorAll('[data-invalid-field]')) {
    field.removeAttribute('aria-invalid');
    field.removeAttribute('aria-describedby');
    delete field.dataset.invalidField;
  }
}

let fieldErrorId = 0;
function marcarErrores(form, details) {
  Object.entries(details || {}).forEach(([name, message]) => {
    const field = Array.from(form.elements).find((input) => input.name === name);
    if (!field || field.dataset.invalidField) return;
    const group = field.closest('.form-group') || field.closest('label') || field.parentElement;
    const help = document.createElement('span');
    help.id = 'field-error-' + ++fieldErrorId;
    help.dataset.fieldError = '';
    help.className = 'help-block';
    help.textContent = message;
    group.classList.add('has-error');
    group.dataset.invalidGroup = '';
    field.dataset.invalidField = 'true';
    field.setAttribute('aria-invalid', 'true');
    field.setAttribute('aria-describedby', help.id);
    group.append(help);
  });
}

const camposPorError = {
  INVALID_NAME: 'nombre', INVALID_LAST_NAME: 'apellido', INVALID_EMAIL: 'email',
  INVALID_PHONE: 'telefono', INVALID_COUNTRY_CODE: 'codigo_pais',
  INVALID_ROOM_TYPE: 'tipo_id', INVALID_STATE: 'estado',
  CHECK_IN_IN_PAST: 'fecha_entrada', INVALID_RANGE: 'fecha_salida',
  PAYMENT_EXCEEDS_BALANCE: 'monto', INVALID_AMOUNT: 'monto'
};

function manejarFormulario(form, submit) {
  const clear = () => limpiarErrores(form);
  form.addEventListener('input', clear);
  form.addEventListener('reset', clear);
  form.addEventListener('invalid', (event) => {
    marcarErrores(form, { [event.target.name]: event.target.validationMessage });
  }, true);
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (form.dataset.saving) return;
    form.dataset.saving = 'true';
    clear();
    const buttons = Array.from(form.querySelectorAll('button[type=submit]')).filter((button) => !button.disabled);
    buttons.forEach((button) => { button.disabled = true; });
    try {
      await submit(Object.fromEntries(new FormData(form)));
    } catch (error) {
      const field = camposPorError[error.code];
      marcarErrores(form, error.details || (field ? { [field]: error.message } : null));
      await notificarError(error);
    } finally {
      delete form.dataset.saving;
      buttons.forEach((button) => { button.disabled = false; });
    }
  });
}

function pintarTabla(tbody, rows, columns, empty) {
  tbody.replaceChildren();
  if (!rows.length) {
    const cell = tbody.insertRow().insertCell();
    cell.colSpan = columns;
    cell.textContent = empty;
    return;
  }
  rows.forEach((values) => {
    const row = tbody.insertRow();
    values.forEach((value) => {
      const cell = row.insertCell();
      if (value instanceof Node) cell.append(value);
      else cell.textContent = value ?? '';
    });
  });
}

function botonAccion(label, style, action, id) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'btn btn-xs btn-' + style;
  button.textContent = label;
  button.dataset.action = action;
  button.dataset.id = id;
  return button;
}

function accionesCrud(id) {
  const group = document.createElement('div');
  group.className = 'btn-group';
  group.append(botonAccion('Editar', 'warning', 'edit', id), botonAccion('Eliminar', 'danger', 'delete', id));
  return group;
}

function configurarCrud({ root, createForm, modal, table, reload, fill, payload = (values) => values }) {
  const editForm = modal.querySelector('form');
  let editingId;
  manejarFormulario(createForm, async (values) => {
    await api('POST', root, payload(values));
    createForm.reset();
    await reload();
    await notificarExito('Registro agregado.');
  });
  manejarFormulario(editForm, async (values) => {
    await api('PUT', root + '/' + encodeURIComponent(editingId), payload(values));
    editForm.reset();
    window.jQuery(modal).modal('hide');
    await reload();
    await notificarExito('Cambios guardados.');
  });
  table.addEventListener('click', async (event) => {
    const button = event.target.closest('button[data-action]');
    if (!button || button.disabled) return;
    button.disabled = true;
    const url = root + '/' + encodeURIComponent(button.dataset.id);
    try {
      if (button.dataset.action === 'edit') {
        const item = await api('GET', url);
        editingId = button.dataset.id;
        editForm.reset();
        fill(editForm, item);
        window.jQuery(modal).modal('show');
      } else if (await confirmarEliminacion()) {
        await api('DELETE', url);
        await reload();
        await notificarExito('Registro eliminado.');
      }
    } catch (error) {
      await notificarError(error);
    } finally {
      button.disabled = false;
    }
  });
}

function formatPhoneInput(value) {
  const digits = String(value || '').replace(/\D/g, '').slice(0, 10);
  return [digits.slice(0, 3), digits.slice(3, 6), digits.slice(6)].filter(Boolean).join(' ');
}

document.addEventListener('input', ({ target }) => {
  if (!target.matches?.('.phone-input')) return;
  const before = target.value.slice(0, target.selectionStart).replace(/\D/g, '').length;
  target.value = formatPhoneInput(target.value);
  let cursor = 0;
  let digits = 0;
  while (cursor < target.value.length && digits < before) {
    if (/\d/.test(target.value[cursor])) digits++;
    cursor++;
  }
  target.setSelectionRange(cursor, cursor);
});
