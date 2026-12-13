(() => {
  const root = '/api/clientes';
  const search = document.getElementById('buscar-clientes');
  const table = document.getElementById('clientes-lista');
  let loadRequest = 0;

  async function reload() {
    const current = ++loadRequest;
    const query = new URLSearchParams({ q: search.elements.q.value.trim() });
    pintarCargando(table, 4);
    let clients;
    try {
      clients = await api('GET', root + '?' + query);
    } catch (error) {
      if (current !== loadRequest) return;
      pintarError(table, 4, reload);
      throw error;
    }
    if (current !== loadRequest) return;
    pintarTabla(table, clients.map((client) => [
      client.nombre + ' ' + client.apellido, client.email,
      client.telefono ? '+' + (client.codigo_pais || '52') + ' ' + formatPhoneInput(client.telefono) : '',
      accionesCrud(client._id)
    ]), 4, 'No se encontraron clientes.');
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
