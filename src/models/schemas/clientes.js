module.exports = {
  bsonType: 'object', required: ['nombre', 'apellido', 'email', 'fecha_registro'], additionalProperties: false,
  properties: {
    _id: { bsonType: 'objectId' }, nombre: { bsonType: 'string', minLength: 1, maxLength: 100 },
    apellido: { bsonType: 'string', minLength: 1, maxLength: 100 },
    email: { bsonType: 'string', maxLength: 150, pattern: '^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$' },
    codigo_pais: { bsonType: ['string', 'null'], enum: ['1', '34', '502', '501', '504', '503', '505', '506', '507', '57', '58', '593', '51', '56', '54', '55', '52', null] },
    telefono: { bsonType: ['string', 'null'], maxLength: 10, pattern: '^\\d{7,10}$' },
    fecha_registro: { bsonType: 'date' }
  }
};
