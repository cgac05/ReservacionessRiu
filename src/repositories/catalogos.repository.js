const { ObjectId, Decimal128 } = require('mongoose').Types;
const { operation } = require('./common');

function createCatalogosRepository(db) {
  return {
    listTypes: () => operation('listTypes', () => db.collection('tipos_habitacion').find({ activo: true }).sort({ nombre: 1 }).toArray()),
    createType: (type) => operation('createType', () => db.collection('tipos_habitacion').insertOne({ ...type, precio_por_noche: Decimal128.fromString(type.precio_por_noche) })),
    listRooms: () => operation('listRooms', () => db.collection('habitaciones').aggregate([
      { $match: { estado: { $ne: 'Baja' } } },
      { $lookup: { from: 'tipos_habitacion', localField: 'tipo.tipo_id', foreignField: '_id', as: '_tipo' } },
      { $project: { numero: 1, piso: 1, estado: 1, tipo: { $arrayElemAt: ['$_tipo.nombre', 0] } } },
      { $sort: { numero: 1 } }
    ]).toArray()),
    createRoom: async ({ numero, piso, tipoId }) => operation('createRoom', async () => {
      const id = new ObjectId(tipoId);
      const type = await db.collection('tipos_habitacion').findOne({ _id: id, activo: true });
      if (!type) return { acknowledged: false };
      return db.collection('habitaciones').insertOne({ numero, piso, estado: 'Disponible', tipo: { tipo_id: id, nombre: type.nombre } });
    })
  };
}

module.exports = { createCatalogosRepository };
