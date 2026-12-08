module.exports = {
  clientes: [
    { key: { email: 1 }, unique: true, name: 'uq_clientes_email' },
    { key: { codigo_pais: 1, telefono: 1 }, partialFilterExpression: { telefono: { $type: 'string' } }, name: 'ix_clientes_codigo_telefono' }
  ],
  tipos_habitacion: [{ key: { nombre: 1 }, unique: true, name: 'uq_tipos_nombre' }],
  habitaciones: [
    { key: { numero: 1 }, unique: true, name: 'uq_habitaciones_numero' },
    { key: { 'tipo.tipo_id': 1, estado: 1 }, name: 'ix_habitaciones_tipo_estado' }
  ],
  reservaciones: [
    { key: { fecha_entrada: 1, fecha_salida: 1 }, name: 'ix_reservaciones_rango' },
    { key: { 'habitaciones.habitacion_id': 1, estado: 1 }, name: 'ix_reservaciones_habitacion_estado' },
    { key: { estado: 1, fecha_entrada: -1 }, name: 'ix_reservaciones_estado_fecha' },
    { key: { 'cliente.email': 1 }, name: 'ix_reservaciones_cliente_email' },
    { key: { 'cliente.cliente_id': 1, fecha_reservacion: -1 }, name: 'ix_reservaciones_cliente_historial' },
    { key: { saldo: 1 }, partialFilterExpression: { saldo: { $gt: 0 } }, name: 'ix_reservaciones_saldo_pendiente' }
  ],
  pagos: [{ key: { reservacion_id: 1, fecha_pago: -1 }, name: 'ix_pagos_reservacion_fecha' }]
};
