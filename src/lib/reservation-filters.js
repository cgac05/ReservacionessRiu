const { parseUtcDate } = require('./fechas');

const allowedStates = ['Pendiente', 'Confirmada', 'Cancelada', 'Finalizada'];

function reservationFilters(query) {
  const estados = [query.estado].flat().filter((state) => allowedStates.includes(state));
  const page = Number(query.pagina);
  return {
    desde: query.desde ? parseUtcDate(query.desde, 'entrada desde') : null,
    hasta: query.hasta ? parseUtcDate(query.hasta, 'salida hasta') : null,
    tipo: typeof query.tipo === 'string' ? query.tipo.slice(0, 50) : '',
    id: typeof query.id === 'string' && /^[a-f\d]{24}$/i.test(query.id) ? query.id : '',
    estados,
    conSaldo: query.conSaldo === '1',
    pagina: Number.isInteger(page) && page > 0 ? Math.min(page, 10000) : 1,
    porPagina: 100
  };
}

module.exports = { allowedStates, reservationFilters };
