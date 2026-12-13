(() => {
  const root = '/api/reservaciones';
  const standalone = document.getElementById('cancelar-reserva-individual');
  if (standalone) {
    manejarFormulario(standalone, async () => {
      await api('DELETE', root + '/' + encodeURIComponent(standalone.dataset.id));
      standalone.reset();
      standalone.hidden = true;
      document.getElementById('cancelacion-estado').textContent = 'Reservación cancelada.';
      await notificarExito('Reservación cancelada.');
    });
    return;
  }

  const filters = document.getElementById('filtros-reservaciones');
  const table = document.getElementById('reservaciones-lista');
  const previous = document.getElementById('pagina-anterior');
  const next = document.getElementById('pagina-siguiente');
  const pageInfo = document.getElementById('reservaciones-pagina');
  const modal = document.getElementById('modal-cancelar-reserva');
  const cancelForm = document.getElementById('cancelar-reserva-form');
  let page = Number(filters.dataset.page) || 1;
  let selectedId;
  let latestRequest = 0;

  function link(label, style, url) {
    const item = document.createElement('a');
    item.title = label;
    item.setAttribute('aria-label', label);
    item.append(icono({ Ticket: 'receipt', Editar: 'edit', Pago: 'credit-card' }[label]));
    item.className = 'btn btn-sm btn-outline-' + style;
    item.href = url;
    return item;
  }

  function badge(state) {
    const colors = { Pendiente: 'yellow', Confirmada: 'blue', Finalizada: 'green', Cancelada: 'red' };
    const label = document.createElement('span');
    label.className = 'badge bg-' + (colors[state] || 'secondary') + '-lt';
    label.textContent = state;
    return label;
  }

  function actions(row) {
    const base = '/reservaciones/' + encodeURIComponent(row._id);
    const group = document.createElement('div');
    group.className = 'btn-group';
    group.append(link('Ticket', 'secondary', base + '/ticket'));
    if (['Pendiente', 'Confirmada'].includes(row.estado)) {
      group.append(link('Editar', 'primary', base + '/editar'));
      if (Number(row.saldo) > 0) group.append(link('Pago', 'primary', base + '/pagos/nuevo'));
      group.append(botonAccion('Cancelar', 'danger', 'cancel', row._id));
    }
    return group;
  }

  function dosLineas(principal, secundaria) {
    const box = document.createElement('div');
    const sub = document.createElement('div');
    sub.className = 'text-secondary small';
    box.textContent = principal;
    sub.textContent = secundaria;
    box.append(sub);
    return box;
  }

  function idCorto(id) {
    const code = document.createElement('code');
    code.className = 'id-corto';
    code.textContent = id.slice(-8);
    code.title = id;
    code.setAttribute('aria-label', 'ID ' + id);
    return code;
  }

  async function load(requestedPage) {
    const current = ++latestRequest;
    const query = new URLSearchParams(new FormData(filters));
    query.set('pagina', requestedPage);
    pintarCargando(table, 8);
    previous.hidden = next.hidden = true;
    pageInfo.textContent = 'Cargando…';
    let result;
    try {
      result = await api('GET', root + '?' + query);
    } catch (error) {
      if (current !== latestRequest) return;
      pageInfo.textContent = 'Error de carga';
      pintarError(table, 8, () => load(requestedPage));
      throw error;
    }
    if (current !== latestRequest) return;
    if (requestedPage > result.paginas) return load(result.paginas);
    page = result.pagina;
    pintarTabla(table, result.rows.map((row) => [
      idCorto(row._id), row.cliente,
      dosLineas(row.entrada + ' → ' + row.salida, row.noches + (Number(row.noches) === 1 ? ' noche' : ' noches')),
      dosLineas(row.habitaciones.join(', '), row.tipos.join(', ')), badge(row.estado), '$' + row.total, '$' + row.saldo, actions(row)
    ]), 8, 'No hay reservaciones para los filtros seleccionados.');
    previous.hidden = page <= 1;
    next.hidden = page >= result.paginas;
    pageInfo.textContent = 'Página ' + page + ' de ' + result.paginas + ' · ' + result.total + ' reservaciones';
  }

  manejarFormulario(filters, async () => {
    await load(1);
    await notificarExito('Resultados actualizados.');
  });
  filters.addEventListener('change', (event) => {
    if (event.target.type === 'checkbox' && filters.checkValidity()) load(1).catch(notificarError);
  });
  document.getElementById('limpiar-filtros').addEventListener('click', () => {
    for (const field of filters.elements) {
      if (!field.name) continue;
      if (field.type === 'checkbox') field.checked = false;
      else field.value = '';
    }
    limpiarErrores(filters);
    load(1).catch(notificarError);
  });
  previous.addEventListener('click', () => load(page - 1).catch(notificarError));
  next.addEventListener('click', () => load(page + 1).catch(notificarError));

  table.addEventListener('click', async (event) => {
    const button = event.target.closest('button[data-action=cancel]');
    if (!button || button.disabled) return;
    button.disabled = true;
    try {
      const id = button.dataset.id;
      const preview = await api('GET', root + '/' + encodeURIComponent(id) + '/cancelacion');
      const client = preview.reservation.cliente;
      document.getElementById('cancelacion-cliente').textContent = client.nombre + ' ' + client.apellido;
      document.getElementById('cancelacion-penalizacion').textContent = preview.penaltyPercent + '%' + (preview.penalty == null ? '' : ' ($' + preview.penalty + ')');
      document.getElementById('cancelacion-reembolso').textContent = '$' + preview.refund;
      selectedId = id;
      cancelForm.reset();
      modal.addEventListener('hidden.bs.modal', () => button.focus(), { once: true });
      bs.Modal.getOrCreateInstance(modal).show();
    } catch (error) {
      await notificarError(error);
    } finally {
      button.disabled = false;
    }
  });

  manejarFormulario(cancelForm, async () => {
    await api('DELETE', root + '/' + encodeURIComponent(selectedId));
    cancelForm.reset();
    bs.Modal.getOrCreateInstance(modal).hide();
    await load(page);
    await notificarExito('Reservación cancelada.');
  });

  load(page).catch(notificarError);
})();
