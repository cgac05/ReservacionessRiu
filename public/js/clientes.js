(() => {
  const root = '/api/clientes';
  const search = document.getElementById('buscar-clientes');
  const table = document.getElementById('clientes-lista');
  let loadRequest = 0;

  async function reload() {
    const current = ++loadRequest;
    const query = new URLSearchParams({ q: search.elements.q.value.trim() });
    const fact = document.querySelector('.facts span');
    const hint = document.getElementById('ayuda-clientes');
    fact.textContent = '…';
    hint.textContent = '';
    pintarCargando(table, 4);
    let clients;
    try {
      clients = await api('GET', root + '?' + query);
    } catch (error) {
      if (current !== loadRequest) return;
      fact.textContent = '—';
      pintarError(table, 4, reload);
      throw error;
    }
    if (current !== loadRequest) return;
    const count = clients.length + (clients.length === 1 ? ' cliente' : ' clientes');
    fact.textContent = count + (clients.length === 1 ? ' encontrado' : ' encontrados');
    hint.textContent = count + '. Busca por nombre, apellido o correo.';
    pintarTabla(table, clients.map((client) => pieza('article', 'contact',
      pieza('span', 'portrait', (client.nombre[0] + client.apellido[0]).toUpperCase()),
      pieza('strong', '', client.nombre + ' ' + client.apellido), pieza('span', '', client.email),
      pieza('span', '', client.telefono ? '+' + (client.codigo_pais || '52') + ' ' + formatPhoneInput(client.telefono) : ''),
      accionesCrud(client._id)
    )), 4, 'No encontramos clientes. Prueba otro nombre o agrega un cliente.');
  }

  configurarCrud({
    root, table, reload,
    createForm: document.getElementById('cliente-form'),
    modal: document.getElementById('editar-cliente'),
    fill(form, { client }) {
      for (const field of ['nombre', 'apellido', 'email']) form.elements[field].value = client[field];
      form.elements.codigo_pais.value = client.codigo_pais || '52';
      form.elements.telefono.value = formatPhoneInput(client.telefono);
    }
  });

  manejarFormulario(search, async () => {
    await reload();
    await notificarExito('Resultados actualizados.');
  });
  search.addEventListener('reset', (event) => {
    event.preventDefault();
    search.elements.q.value = '';
    reload().catch(notificarError);
  });
  reload().catch(notificarError);
})();
