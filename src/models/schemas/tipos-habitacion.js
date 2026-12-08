module.exports = {
  bsonType: 'object', required: ['nombre', 'capacidad', 'precio_por_noche', 'activo'], additionalProperties: false,
  properties: {
    _id: { bsonType: 'objectId' }, nombre: { bsonType: 'string', minLength: 1, maxLength: 50 },
    descripcion: { bsonType: ['string', 'null'], maxLength: 200 },
    capacidad: { bsonType: 'int', minimum: 1, maximum: 20 }, precio_por_noche: { bsonType: 'decimal' }, activo: { bsonType: 'bool' }
  }
};
