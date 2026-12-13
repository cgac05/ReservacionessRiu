(() => {
  const now = new Date();
  const hour = now.getHours();
  const greeting = hour < 12 ? 'Buenos días' : hour < 19 ? 'Buenas tardes' : 'Buenas noches';
  document.getElementById('saludo').textContent = greeting + ', Christian';
  const date = new Intl.DateTimeFormat('es-MX', { dateStyle: 'full' }).format(now);
  document.getElementById('fecha-local').textContent = date[0].toUpperCase() + date.slice(1);

  function localDay(offset) {
    const day = new Date(now);
    day.setDate(day.getDate() + offset);
    return [day.getFullYear(), day.getMonth() + 1, day.getDate()].map(n => String(n).padStart(2, '0')).join('-');
  }

  function link(url, ...content) {
    const a = pieza('a', '', ...content);
    a.href = url;
    return a;
  }

  async function load(target, placeholder, render) {
    target.replaceChildren(placeholder);
    try {
      target.replaceChildren(await render());
    } catch {
      const retry = pieza('button', 'btn btn-link', 'Reintentar');
      retry.onclick = () => load(target, placeholder, render);
      target.replaceChildren('No se pudo consultar', retry);
    }
  }

  const active = 'estado=Pendiente&estado=Confirmada';
  const pending = '/reservaciones?estado=Pendiente';
  const balance = '/reservaciones?' + active + '&conSaldo=1';
  const available = '/api/disponibilidad?desde=' + localDay(0) + '&hasta=' + localDay(1);
  const create = '/reservaciones/nueva';
  const items = document.querySelectorAll('.today li');
  function summary(index, url, count, singular, plural) {
    const row = n => link(url, pieza('b', '', n), n === 1 ? singular : plural, icono('chevron-right'));
    load(items[index], row('…'), async () => row(await count()));
  }
  summary(0, pending, async () => (await api('GET', '/api' + pending)).total,
    'reservación pendiente de confirmar', 'reservaciones pendientes de confirmar');
  summary(1, balance, async () => (await api('GET', '/api' + balance)).total,
    'reservación con saldo por cobrar', 'reservaciones con saldo por cobrar');
  summary(2, create, async () => (await api('GET', available)).length,
    'habitación libre esta noche', 'habitaciones libres esta noche');

  const short = new Intl.DateTimeFormat('es-MX', { day: 'numeric', month: 'short' });
  load(document.getElementById('llegadas'), 'Cargando…', async () => {
    const url = '/api/reservaciones?desde=' + localDay(0) + '&' + active;
    const first = await api('GET', url);
    // La última página contiene las entradas más cercanas.
    const page = async n => n === 1 ? first.rows : (await api('GET', url + '&pagina=' + n)).rows;
    const rows = await page(first.paginas);
    if (rows.length < 5 && first.paginas > 1) rows.push(...await page(first.paginas - 1));
    if (!rows.length) return pieza('div', '', 'No hay llegadas programadas', link(create, 'Registrar una reservación'));
    rows.sort((a, b) => a.entrada.localeCompare(b.entrada));
    const list = pieza('ul', 'arrivals');
    for (const row of rows.slice(0, 5)) {
      const date = short.format(new Date(row.entrada + 'T12:00:00'));
      const duration = estancia(row.entrada, row.salida, row.noches);
      duration.firstElementChild.replaceWith(date);
      list.append(pieza('li', '', pieza('strong', '', row.cliente), duration,
        pieza('span', 'pill ' + row.estado, row.estado),
        link('/reservaciones/' + encodeURIComponent(row._id) + '/ticket', 'Ticket')));
    }
    return list;
  });
})();
