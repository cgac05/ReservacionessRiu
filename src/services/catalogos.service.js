const { AppError } = require('../lib/errors');
const { toCents } = require('../lib/dinero');

function createCatalogosService(repository) {
  return {
    listTypes: () => repository.listTypes(),
    listRooms: () => repository.listRooms(),
    async createType(input) {
      const nombre = String(input.nombre || '').trim();
      const descripcion = String(input.descripcion || '').trim();
      const capacidad = Number(input.capacidad);
      const cents = toCents(input.precio_por_noche, 'precio por noche');
      if (!nombre || nombre.length > 50 || !Number.isInteger(capacidad) || capacidad < 1 || capacidad > 20 || cents <= 0n || cents > 9999999999n) {
        throw new AppError('Revisa nombre, capacidad y precio del tipo de habitación', 400, 'INVALID_TYPE');
      }
      return repository.createType({ nombre, descripcion: descripcion || null, capacidad, precio_por_noche: input.precio_por_noche, activo: true });
    },
    async createRoom(input) {
      const numero = String(input.numero || '').trim();
      const piso = Number(input.piso);
      if (!numero || numero.length > 10 || !Number.isInteger(piso) || piso < 0 || !/^[a-f\d]{24}$/i.test(input.tipo_id || '')) {
        throw new AppError('Revisa número, piso y tipo de habitación', 400, 'INVALID_ROOM');
      }
      const result = await repository.createRoom({ numero, piso, tipoId: input.tipo_id });
      if (!result.acknowledged) throw new AppError('El tipo de habitación no está activo', 400, 'INVALID_ROOM_TYPE');
      return result;
    }
  };
}

module.exports = { createCatalogosService };
