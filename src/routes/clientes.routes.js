const express = require('express');
const Cliente = require('../models/cliente.model');
const Reservacion = require('../models/reservacion.model');
const { AppError, responderError } = require('../lib/errors');
const { serializar } = require('../lib/serializar');
const { normalizePhone, isValidPhone, isValidCountryCode } = require('../lib/telefonos');

const router = express.Router();

// Toma solo los campos de contacto, los normaliza y los valida.
function datosCliente(body) {
  const nombre = String(body.nombre || '').trim();
  const apellido = String(body.apellido || '').trim();
  const email = String(body.email || '').trim().toLowerCase();
  const telefonoEscrito = String(body.telefono || '').trim();
  const telefono = telefonoEscrito ? normalizePhone(telefonoEscrito) : null;
  // El hotel está en México: si no llega la lada, se usa 52.
  const codigo_pais = telefonoEscrito ? normalizePhone(body.codigo_pais || '52') : null;
  if (!nombre || nombre.length > 100) throw new AppError('Escribe un nombre de hasta 100 caracteres', 400, 'INVALID_NAME');
  if (!apellido || apellido.length > 100) throw new AppError('Escribe un apellido de hasta 100 caracteres', 400, 'INVALID_LAST_NAME');
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || email.length > 150) throw new AppError('Escribe un correo electrónico válido', 400, 'INVALID_EMAIL');
  if (telefonoEscrito && !isValidPhone(telefono)) throw new AppError('El teléfono debe contener entre 7 y 10 dígitos', 400, 'INVALID_PHONE');
  if (telefonoEscrito && !isValidCountryCode(codigo_pais)) throw new AppError('Selecciona un país válido para el teléfono', 400, 'INVALID_COUNTRY_CODE');
  return { nombre, apellido, email, codigo_pais, telefono };
}

// Total de reservaciones del cliente y las cinco más recientes.
async function historial(clienteId) {
  const filtro = { 'cliente.cliente_id': clienteId };
  const reservationCount = await Reservacion.countDocuments(filtro);
  const reservations = await Reservacion.find(filtro)
    .select('fecha_entrada fecha_salida estado total pagado')
    .sort({ fecha_reservacion: -1 })
    .limit(5)
    .lean();
  return { reservationCount, reservations };
}

// GET /api/clientes: lista los clientes ordenados por apellido; ?q= busca por nombre, apellido o correo y ?sort=desc invierte el orden.
router.get('/', async (req, res) => {
  try {
    const filtro = {};
    const texto = String(req.query.q ?? '').trim();
    if (texto) {
      const regex = new RegExp(texto.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filtro.$or = [{ nombre: regex }, { apellido: regex }, { email: regex }];
    }
    const orden = req.query.sort === 'desc' ? -1 : 1;
    const clientes = await Cliente.find(filtro)
      .select('nombre apellido email codigo_pais telefono')
      .sort({ apellido: orden, nombre: orden })
      .lean();
    res.status(200).json(serializar(clientes));
  } catch (e) {
    responderError(res, e, 'Error al obtener clientes');
  }
});

// GET /api/clientes/buscar: busca un huésped por ?telefono= y ?codigo_pais= y devuelve su historial de reservaciones.
router.get('/buscar', async (req, res) => {
  try {
    const telefono = normalizePhone(req.query.telefono);
    const codigo_pais = normalizePhone(req.query.codigo_pais);
    if (!isValidPhone(telefono) || !isValidCountryCode(codigo_pais)) {
      throw new AppError('Selecciona un país y escribe un teléfono de 7 a 10 dígitos', 400, 'INVALID_PHONE');
    }
    const cliente = await Cliente.findOne({ telefono, codigo_pais }).select('nombre apellido email codigo_pais telefono').lean();
    if (!cliente) {
      return res.status(200).json({ client: null });
    }
    const { reservationCount, reservations } = await historial(cliente._id);
    res.status(200).json(serializar({
      client: cliente,
      reservationCount,
      reservations: reservations.map((r) => ({
        _id: r._id,
        entrada: r.fecha_entrada.toISOString().slice(0, 10),
        salida: r.fecha_salida.toISOString().slice(0, 10),
        estado: r.estado,
        total: r.total,
        pagado: r.pagado
      }))
    }));
  } catch (e) {
    responderError(res, e, 'Error al buscar el cliente');
  }
});

// GET /api/clientes/:id: obtiene un cliente con su total de reservaciones y las cinco más recientes.
router.get('/:id', async (req, res) => {
  try {
    const cliente = await Cliente.findById(req.params.id).lean();
    if (!cliente) {
      return res.status(404).json({ error: { code: 'CLIENT_NOT_FOUND', message: 'No se encontró el cliente' } });
    }
    const { reservationCount, reservations } = await historial(cliente._id);
    res.status(200).json(serializar({ client: cliente, reservationCount, reservations }));
  } catch (e) {
    responderError(res, e, 'Error al obtener el cliente');
  }
});

// POST /api/clientes: registra un cliente nuevo (el correo no puede repetirse).
router.post('/', async (req, res) => {
  try {
    const nuevoCliente = new Cliente(datosCliente(req.body));
    const clienteGuardado = await nuevoCliente.save();
    res.status(201).location(`/api/clientes/${clienteGuardado._id}`).json(serializar({ client: clienteGuardado.toObject() }));
  } catch (e) {
    responderError(res, e, 'Error al crear cliente');
  }
});

// PUT /api/clientes/:id: actualiza los datos de contacto de un cliente.
router.put('/:id', async (req, res) => {
  try {
    const clienteActualizado = await Cliente.findByIdAndUpdate(
      req.params.id,
      { $set: datosCliente(req.body) },
      { new: true, runValidators: true }
    ).lean();
    if (!clienteActualizado) {
      return res.status(404).json({ error: { code: 'CLIENT_NOT_FOUND', message: 'No se encontró el cliente' } });
    }
    res.status(200).json(serializar({ client: clienteActualizado }));
  } catch (e) {
    responderError(res, e, 'Error al actualizar cliente');
  }
});

// DELETE /api/clientes/:id: elimina un cliente si no tiene reservaciones.
router.delete('/:id', async (req, res) => {
  try {
    if (await Reservacion.exists({ 'cliente.cliente_id': req.params.id })) {
      throw new AppError('El cliente tiene reservaciones', 409, 'IN_USE');
    }
    const clienteEliminado = await Cliente.findByIdAndDelete(req.params.id);
    if (!clienteEliminado) {
      return res.status(404).json({ error: { code: 'CLIENT_NOT_FOUND', message: 'No se encontró el cliente' } });
    }
    res.status(200).json({ _id: req.params.id, deleted: true });
  } catch (e) {
    responderError(res, e, 'Error al eliminar el cliente');
  }
});

module.exports = router;
