(() => {
  const typesPath = '/api/tipos-habitacion';
  const roomsPath = '/api/habitaciones';
  const typesBody = document.getElementById('tipos-lista');
  const roomsBody = document.getElementById('habitaciones-lista');
  const roomForm = document.getElementById('habitacion-form');
  const roomModal = document.getElementById('editar-habitacion');

  const facts = document.querySelectorAll('.facts span');
  document.getElementById('alta-habitacion').addEventListener('show.bs.modal', event => {
    roomForm.elements.piso.value = event.relatedTarget?.dataset.floor ?? '';
  });

  function fillTypes(select, types) {
    const selected = select.value;
    select.replaceChildren(new Option('Selecciona', ''));
    types.filter((type) => type.activo !== false).forEach((type) => select.add(new Option(type.nombre, type._id)));
    select.value = Array.from(select.options).some((option) => option.value === selected) ? selected : '';
  }

  async function reload() {
    facts.forEach(el => el.textContent = '…');
    pintarCargando(typesBody, 5);
    pintarCargando(roomsBody, 5);
    const results = await Promise.allSettled([loadTypes(), loadRooms()]);
    const failure = results.find(result => result.status === 'rejected');
    if (failure) throw failure.reason;
  }

  async function loadTypes() {
    const types = await api('GET', typesPath + '?todos=1').catch(error => {
      facts[0].textContent = '—';
      pintarError(typesBody, 5, reload);
      throw error;
    });
    const active = types.filter(type => type.activo).length;
    facts[0].textContent = active + (active === 1 ? ' tipo activo' : ' tipos activos');
    fillTypes(roomForm.elements.tipo_id, types);
    fillTypes(roomModal.querySelector('select[name=tipo_id]'), types);
    pintarTabla(typesBody, types.map(type =>
      pieza('article', 'rate card',
        pieza('strong', '', type.nombre),
        pieza('span', 'context', icono('users'), ' ' + type.capacidad + ' personas', type.activo ? '' : ' (inactivo)'),
        pieza('b', 'amount', '$' + type.precio_por_noche),
        accionesCrud(type._id))
    ), 5, 'Agrega un tipo para definir las tarifas.');
  }

  async function loadRooms() {
    const rooms = await api('GET', roomsPath).catch(error => {
      facts[1].textContent = facts[2].textContent = '—';
      pintarError(roomsBody, 5, reload);
      throw error;
    });
    facts[1].textContent = rooms.length + (rooms.length === 1 ? ' habitación' : ' habitaciones');
    facts[2].textContent = rooms.filter(room => room.estado === 'Mantenimiento').length + ' en mantenimiento';
    const floors = new Map();
    for (const room of rooms) {
      if (!floors.has(room.piso)) floors.set(room.piso, pieza('div', 'tiles'));
      const edit = botonAccion('Editar habitación ' + room.numero, 'primary', 'edit', room._id);
      edit.className = 'tile ' + room.estado;
      const type = room.tipo?.tipo_id?.nombre || room.tipo?.nombre || '';
      edit.setAttribute('aria-label', [edit.title, type, room.estado].join(', '));
      edit.replaceChildren(pieza('b', 'amount', room.numero), pieza('span', '', type));
      const remove = botonAccion('Eliminar', 'danger', 'delete', room._id);
      floors.get(room.piso).append(pieza('div', 'room', edit, menuAcciones(remove)));
    }
    for (const [floor, tiles] of floors) {
      const add = pieza('button', 'tile add-room', icono('plus'), 'Agregar habitación en el piso ' + floor);
      Object.assign(add.dataset, { bsToggle: 'modal', bsTarget: '#alta-habitacion', floor });
      tiles.append(add);
    }
    const blocks = [...floors].sort(([a], [b]) => a - b).map(([floor, tiles]) =>
      pieza('section', 'floor', pieza('h3', '', 'Piso ' + floor), tiles));
    pintarTabla(roomsBody, blocks, 5, 'Agrega habitaciones para ver el mapa por piso.');
  }

  configurarCrud({
    root: typesPath, reload, table: typesBody,
    createForm: document.getElementById('tipo-form'), modal: document.getElementById('editar-tipo'),
    fill(form, type) {
      for (const field of ['nombre', 'capacidad', 'precio_por_noche', 'descripcion', 'activo']) {
        form.elements[field].value = type[field] ?? '';
      }
    },
    payload(values) {
      if ('activo' in values) values.activo = values.activo === 'true';
      return values;
    }
  });

  configurarCrud({
    root: roomsPath, reload, table: roomsBody, createForm: roomForm, modal: roomModal,
    fill(form, room) {
      for (const field of ['numero', 'piso', 'estado']) form.elements[field].value = room[field];
      const typeId = room.tipo.tipo_id?._id || room.tipo.tipo_id;
      form.elements.tipo_id.value = typeId;
    }
  });

  reload().catch(notificarError);
})();
