(() => {
  const typesPath = '/api/tipos-habitacion';
  const roomsPath = '/api/habitaciones';
  const typesBody = document.getElementById('tipos-lista');
  const roomsBody = document.getElementById('habitaciones-lista');
  const roomForm = document.getElementById('habitacion-form');
  const roomModal = document.getElementById('editar-habitacion');

  function fillTypes(select, types) {
    const selected = select.value;
    select.replaceChildren(new Option('Selecciona', ''));
    types.filter((type) => type.activo !== false).forEach((type) => select.add(new Option(type.nombre, type._id)));
    select.value = Array.from(select.options).some((option) => option.value === selected) ? selected : '';
  }

  async function reload() {
    pintarCargando(typesBody, 5);
    pintarCargando(roomsBody, 5);
    const results = await Promise.allSettled([loadTypes(), loadRooms()]);
    const failure = results.find(result => result.status === 'rejected');
    if (failure) throw failure.reason;
  }

  async function loadTypes() {
    const types = await api('GET', typesPath + '?todos=1').catch(error => {
      pintarError(typesBody, 5, reload);
      throw error;
    });
    fillTypes(roomForm.elements.tipo_id, types);
    fillTypes(roomModal.querySelector('select[name=tipo_id]'), types);
    pintarTabla(typesBody, types.map((type) => [
      type.nombre, type.capacidad, '$' + type.precio_por_noche,
      type.activo ? 'Activo' : 'Inactivo', accionesCrud(type._id)
    ]), 5, 'No hay tipos de habitación.');
  }

  async function loadRooms() {
    const rooms = await api('GET', roomsPath).catch(error => {
      pintarError(roomsBody, 5, reload);
      throw error;
    });
    pintarTabla(roomsBody, rooms.map((room) => [
      room.numero, room.piso, room.tipo?.tipo_id?.nombre || room.tipo?.nombre,
      room.estado, accionesCrud(room._id)
    ]), 5, 'No hay habitaciones.');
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
