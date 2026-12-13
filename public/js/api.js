const bs = window.tabler;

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

function icono(name) {
  const icon = document.createElement('i');
  icon.className = 'ti ti-' + name;
  icon.setAttribute('aria-hidden', 'true');
  return icon;
}

async function notificar(msg, icon) {
  const error = icon === 'error';
  const toast = document.createElement('div');
  toast.className = 'toast ' + (error ? 'aviso-error' : 'aviso-exito');
  toast.setAttribute('role', error ? 'alert' : 'status');
  const body = document.createElement('div');
  body.className = 'toast-body d-flex gap-2 align-items-center';
  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'btn-close ms-auto';
  close.setAttribute('aria-label', 'Cerrar aviso');
  close.dataset.bsDismiss = 'toast';
  body.append(icono(error ? 'alert-circle' : 'check'), document.createTextNode(msg), close);
  toast.append(body);
  document.getElementById('notificaciones').append(toast);
  const instance = new bs.Toast(toast, { animation: false, autohide: !error, delay: 4000 });
  toast.addEventListener('hidden.bs.toast', () => {
    instance.dispose();
    toast.remove();
  }, { once: true });
  return new Promise(resolve => {
    toast.addEventListener('shown.bs.toast', () => resolve(), { once: true });
    instance.show();
  });
}

function notificarExito(msg) { return notificar(msg, 'success'); }
function notificarError(err) { return notificar(err.message || String(err), 'error'); }

let confirmDialog;
async function confirmarEliminacion() {
  const text = '¿Confirmas que quieres eliminar este registro?';
  if (!bs?.Modal) return window.confirm(text);
  if (!confirmDialog) {
    confirmDialog = document.createElement('div');
    confirmDialog.className = 'modal fade';
    confirmDialog.tabIndex = -1;
    confirmDialog.setAttribute('aria-labelledby', 'confirm-title');
    confirmDialog.innerHTML = '<div class="modal-dialog modal-dialog-centered"><div class="modal-content">' +
      '<h2 class="modal-body h3 mb-0" id="confirm-title"></h2><div class="modal-footer">' +
      '<button type="button" class="btn" data-bs-dismiss="modal">Volver</button>' +
      '<button type="button" class="btn btn-danger">Eliminar</button></div></div></div>';
    confirmDialog.querySelector('h2').textContent = text;
    document.body.append(confirmDialog);
  }
  const modal = bs.Modal.getOrCreateInstance(confirmDialog);
  return new Promise((resolve) => {
    let confirmed = false;
    confirmDialog.querySelector('.btn-danger').onclick = () => {
      confirmed = true;
      modal.hide();
    };
    confirmDialog.addEventListener('shown.bs.modal', () => confirmDialog.querySelector('button').focus(), { once: true });
    confirmDialog.addEventListener('hidden.bs.modal', () => resolve(confirmed), { once: true });
    modal.show();
  });
}

function limpiarErrores(form) {
  for (const text of form.querySelectorAll('[data-field-error]')) text.remove();
  for (const field of form.querySelectorAll('[data-invalid-field]')) {
    field.classList.remove('is-invalid');
    field.removeAttribute('aria-invalid');
    if (field.dataset.invalidField) field.setAttribute('aria-describedby', field.dataset.invalidField);
    else field.removeAttribute('aria-describedby');
    delete field.dataset.invalidField;
  }
}

let fieldErrorId = 0;
function marcarErrores(form, details) {
  Object.entries(details || {}).forEach(([name, message]) => {
    const field = Array.from(form.elements).find((input) => input.name === name);
    if (!field || field.hasAttribute('data-invalid-field')) return;
    const help = document.createElement('div');
    help.id = 'field-error-' + ++fieldErrorId;
    help.dataset.fieldError = '';
    help.className = 'invalid-feedback d-block';
    help.textContent = message;
    field.classList.add('is-invalid');
    field.dataset.invalidField = field.getAttribute('aria-describedby') || '';
    field.setAttribute('aria-invalid', 'true');
    field.setAttribute('aria-describedby', (field.dataset.invalidField + ' ' + help.id).trim());
    (field.closest('.input-group') || field).after(help);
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
      const body = form.querySelector('.modal-body');
      if (body) {
        const alert = document.createElement('div');
        alert.dataset.fieldError = '';
        alert.className = 'alert alert-danger';
        alert.setAttribute('role', 'alert');
        alert.textContent = error.message;
        body.prepend(alert);
      }
      notificarError(error);
    } finally {
      delete form.dataset.saving;
      buttons.forEach((button) => { button.disabled = false; });
    }
  });
}

function pieza(tag, clase, ...contenido) {
  const node = document.createElement(tag);
  node.className = clase;
  node.append(...contenido);
  return node;
}

function menuAcciones(...items) {
  const toggle = pieza('button', 'btn btn-icon', icono('dots'));
  toggle.type = 'button';
  toggle.dataset.bsToggle = 'dropdown';
  toggle.setAttribute('aria-label', 'Más acciones');
  toggle.setAttribute('aria-expanded', 'false');
  for (const item of items) {
    item.className = 'dropdown-item gap-2' + (['delete','cancel'].includes(item.dataset.action) ? ' destructive' : '');
    item.append(item.title);
  }
  return pieza('div', 'dropdown', toggle, pieza('div', 'dropdown-menu dropdown-menu-end', ...items));
}

function pintarCargando(tbody, columns) {
  tbody.setAttribute('aria-busy', 'true');
  if (!tbody.insertRow) { tbody.textContent = 'Cargando…'; return; }
  tbody.replaceChildren();
  for (let i = 0; i < 3; i++) {
    const row = tbody.insertRow();
    row.className = 'placeholder-glow';
    row.setAttribute('aria-hidden', 'true');
    for (let j = 0; j < columns; j++) {
      row.insertCell().innerHTML = '<span class="placeholder rounded col-9"></span>';
    }
  }
}

function pintarError(tbody, columns, retry) {
  pintarTabla(tbody, [], columns, 'No se pudieron cargar los datos.');
  const cell = tbody.rows ? tbody.rows[0].cells[0] : tbody.firstElementChild;
  cell.firstElementChild.replaceWith(icono('alert-circle'));
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'btn btn-sm ms-2';
  button.textContent = 'Reintentar';
  button.addEventListener('click', () => retry().catch(notificarError));
  cell.append(button);
}

function pintarTabla(tbody, rows, columns, empty) {
  tbody.setAttribute('aria-busy', 'false');
  tbody.replaceChildren();
  if (!tbody.insertRow) {
    if (rows.length) tbody.append(...rows);
    else tbody.append(pieza('div', 'p-3', icono('inbox'), ' ' + empty));
    return;
  }
  if (!rows.length) {
    const cell = tbody.insertRow().insertCell();
    cell.colSpan = columns;
    cell.className = 'text-center py-5';
    cell.append(icono('inbox'), document.createTextNode(' ' + empty));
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
  button.className = 'btn btn-sm btn-outline-' + style;
  button.title = label;
  button.setAttribute('aria-label', label);
  button.append(icono({ edit: 'edit', delete: 'trash', cancel: 'ban' }[action]));
  button.dataset.action = action;
  button.dataset.id = id;
  return button;
}

function accionesCrud(id) {
  return menuAcciones(botonAccion('Editar', 'primary', 'edit', id), botonAccion('Eliminar', 'danger', 'delete', id));
}

function configurarCrud({ root, createForm, modal, table, reload, fill, payload = (values) => values }) {
  const editForm = modal.querySelector('form');
  let editingId;
  manejarFormulario(createForm, async (values) => {
    await api('POST', root, payload(values));
    createForm.reset();
    const dialog = createForm.closest('.modal');
    if (dialog) bs.Modal.getOrCreateInstance(dialog).hide();
    await reload();
    await notificarExito('Registro agregado.');
  });
  manejarFormulario(editForm, async (values) => {
    await api('PUT', root + '/' + encodeURIComponent(editingId), payload(values));
    editForm.reset();
    bs.Modal.getOrCreateInstance(modal).hide();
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
        modal.addEventListener('hidden.bs.modal', () => (button.closest('.dropdown')?.querySelector('[data-bs-toggle]') || button).focus(), { once: true });
        bs.Modal.getOrCreateInstance(modal).show();
      } else if (await confirmarEliminacion()) {
        await api('DELETE', url);
        await reload();
        await notificarExito('Registro eliminado.');
      }
    } catch (error) {
      await notificarError(error);
    } finally {
      button.disabled = false;
      if (button.dataset.action === 'delete') (button.closest('.dropdown')?.querySelector('[data-bs-toggle]') || button).focus();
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

function estancia(start, end, nights) {
  const bar = pieza('progress', 'stay');
  bar.max = 14;
  bar.value = nights;
  bar.setAttribute('aria-label', 'Duración en noches');
  return pieza('div', 'duration', pieza('div', 'd-flex justify-content-between gap-2', pieza('span', '', start), pieza('span', '', end)),
    bar, nights + (Number(nights) === 1 ? ' noche' : ' noches'));
}
