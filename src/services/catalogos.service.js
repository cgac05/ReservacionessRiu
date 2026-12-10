const { AppError } = require('../lib/errors');
const { toCents, fromCents } = require('../lib/dinero');
const { withLocks } = require('../lib/mutex');

function roomFilters({ tipo, estado, piso }) {
  const filter = {};
  if (tipo !== undefined) {
    if (typeof tipo !== 'string' || !/^[a-f\d]{24}$/i.test(tipo)) {
      throw new AppError('Tipo de habitación inválido', 400, 'INVALID_ROOM_TYPE');
    }
    filter['tipo.tipo_id'] = tipo;
  }
  if (estado !== undefined) {
    if (!['Disponible', 'Mantenimiento', 'Baja'].includes(estado)) {
      throw new AppError('El estado de la habitación no es válido', 400, 'INVALID_ROOM');
    }
    filter.estado = estado;
  }
  if (piso !== undefined) {
    if (typeof piso !== 'string' || !/^\d+$/.test(piso) || !Number.isSafeInteger(Number(piso))) {
      throw new AppError('El piso debe ser un entero no negativo', 400, 'INVALID_ROOM');
    }
    filter.piso = Number(piso);
  }
  return filter;
}

function typeValues(input) {
  const nombre = String(input.nombre || '').trim();
  const descripcion = String(input.descripcion || '').trim();
  const capacidad = Number(input.capacidad);
  const cents = toCents(input.precio_por_noche, 'precio por noche');
  if (!nombre || nombre.length > 50 || descripcion.length > 200 || !Number.isInteger(capacidad) ||
      capacidad < 1 || capacidad > 20 || cents <= 0n || cents > 9999999999n) {
    throw new AppError('Revisa nombre, descripción, capacidad y precio del tipo de habitación', 400, 'INVALID_TYPE');
  }
  return { nombre, descripcion: descripcion || null, capacidad, precio_por_noche: fromCents(cents) };
}

function roomValues(input) {
  const numero = String(input.numero || '').trim();
  const piso = Number(input.piso);
  if (!numero || numero.length > 10 || !Number.isInteger(piso) || piso < 0 || !/^[a-f\d]{24}$/i.test(input.tipo_id || '')) {
    throw new AppError('Revisa número, piso y tipo de habitación', 400, 'INVALID_ROOM');
  }
  return { numero, piso, tipoId: String(input.tipo_id).toLowerCase() };
}

function requiredType(type) {
  if (!type) throw new AppError('No se encontró el tipo de habitación', 404, 'ROOM_TYPE_NOT_FOUND');
  return type;
}

function requiredRoom(room) {
  if (!room) throw new AppError('No se encontró la habitación', 404, 'ROOM_NOT_FOUND');
  return room;
}

function createCatalogosService(repository) {
  return {
    listTypes: (includeInactive) => repository.listTypes(includeInactive),
    listRooms: () => repository.listRooms(),
    async listApiRooms(query) {
      return repository.listRoomsWithType(roomFilters(query));
    },
    async createType(input) {
      return repository.createType({ ...typeValues(input), activo: true });
    },
    async getType(id) {
      return requiredType(await repository.findTypeById(id));
    },
    async updateType(id, input) {
      const values = typeValues(input);
      if (input.activo !== undefined) {
        if (typeof input.activo !== 'boolean') throw new AppError('El indicador activo debe ser booleano', 400, 'INVALID_TYPE');
        values.activo = input.activo;
      }
      return withLocks([`tipo:${String(id).toLowerCase()}`], async () => requiredType(await repository.updateType(id, values)));
    },
    async deleteType(id) {
      return withLocks([`tipo:${String(id).toLowerCase()}`], async () => {
        const result = await repository.deleteType(id);
        requiredType(result.deletedCount);
        return result;
      });
    },
    async createRoom(input) {
      const values = roomValues(input);
      return withLocks([`tipo:${values.tipoId.toLowerCase()}`], async () => {
        const result = await repository.createRoom(values);
        if (!result.acknowledged) throw new AppError('El tipo de habitación no está activo', 400, 'INVALID_ROOM_TYPE');
        return result;
      });
    },
    async getRoom(id) {
      return requiredRoom(await repository.findRoomById(id));
    },
    async updateRoom(id, input) {
      const values = roomValues(input);
      if (input.estado !== undefined) {
        if (!['Disponible', 'Mantenimiento', 'Baja'].includes(input.estado)) {
          throw new AppError('El estado de la habitación no es válido', 400, 'INVALID_ROOM');
        }
        values.estado = input.estado;
      }
      return withLocks([String(id).toLowerCase(), `tipo:${values.tipoId.toLowerCase()}`], async () => {
        requiredRoom(await repository.findRoomById(id));
        return requiredRoom(await repository.updateRoom(id, values));
      });
    },
    async deleteRoom(id) {
      return withLocks([String(id).toLowerCase()], async () => {
        const result = await repository.deleteRoom(id);
        requiredRoom(result.deletedCount);
        return result;
      });
    }
  };
}

module.exports = { createCatalogosService };
