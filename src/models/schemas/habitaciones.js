module.exports = {
  bsonType: 'object', required: ['numero', 'piso', 'estado', 'tipo'], additionalProperties: false,
  properties: {
    _id: { bsonType: 'objectId' }, numero: { bsonType: 'string', minLength: 1, maxLength: 10 }, piso: { bsonType: 'int', minimum: 0 },
    estado: { enum: ['Disponible', 'Mantenimiento', 'Baja'] },
    tipo: { bsonType: 'object', required: ['tipo_id', 'nombre'], additionalProperties: false,
      properties: { tipo_id: { bsonType: 'objectId' }, nombre: { bsonType: 'string', maxLength: 50 } } }
  }
};
