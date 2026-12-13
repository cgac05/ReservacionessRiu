const express = require('express');
const Habitacion = require('../models/habitacion.model');
const TipoHabitacion = require('../models/tipo-habitacion.model');
const Reservacion = require('../models/reservacion.model');
const { AppError, responderError } = require('../lib/errors');
const { serializar } = require('../lib/serializar');

const router = express.Router();
const ESTADOS_HABITACION = ['Disponible', 'Mantenimiento', 'Baja'];
const noEncontrada = { error: { code: 'ROOM_NOT_FOUND', message: 'No se encontró la habitación' } };

// Filtros opcionales del inventario: tipo, estado y piso.
function filtroHabitaciones({ tipo, estado, piso }) {
  const filtro = {};
  if (tipo !== undefined) {
    if (typeof tipo !== 'string' || !/^[a-f\d]{24}$/i.test(tipo)) throw new AppError('Tipo de habitación inválido', 400, 'INVALID_ROOM_TYPE');
    filtro['tipo.tipo_id'] = tipo;
  }
  if (estado !== undefined) {
    if (!ESTADOS_HABITACION.includes(estado)) throw new AppError('El estado de la habitación no es válido', 400, 'INVALID_ROOM');
    filtro.estado = estado;
  }
  if (piso !== undefined) {
    if (typeof piso !== 'string' || !/^\d+$/.test(piso)) throw new AppError('El piso debe ser un entero no negativo', 400, 'INVALID_ROOM');
    filtro.piso = Number(piso);
  }
  return filtro;
}

// Valida número, piso y tipo; busca el tipo activo para guardar su nombre en la habitación.
async function datosHabitacion(body) {
  const numero = String(body.numero || '').trim();
  const piso = Number(body.piso);
  if (!numero || numero.length > 10 || !Number.isInteger(piso) || piso < 0 || !/^[a-f\d]{24}$/i.test(body.tipo_id || '')) {
    throw new AppError('Revisa número, piso y tipo de habitación', 400, 'INVALID_ROOM');
  }
  const tipo = await TipoHabitacion.findOne({ _id: body.tipo_id, activo: true }).select('nombre').lean();
  if (!tipo) throw new AppError('El tipo de habitación no está activo', 400, 'INVALID_ROOM_TYPE');
  const datos = { numero, piso, tipo: { tipo_id: tipo._id, nombre: tipo.nombre } };
  if (body.estado !== undefined) {
    if (!ESTADOS_HABITACION.includes(body.estado)) throw new AppError('El estado de la habitación no es válido', 400, 'INVALID_ROOM');
    datos.estado = body.estado;
  }
  return datos;
}

// GET /api/habitaciones: lista las habitaciones con su tipo (populate); filtros opcionales ?tipo=, ?estado= y ?piso=.
router.get('/', async (req, res) => {
  try {
    const habitaciones = await Habitacion.find(filtroHabitaciones(req.query))
      .populate('tipo.tipo_id', 'nombre precio_por_noche')
      .sort({ numero: 1 })
      .lean();
    res.status(200).json(serializar(habitaciones));
  } catch (e) {
    responderError(res, e, 'Error al obtener habitaciones');
  }
});

// GET /api/habitaciones/:id: obtiene una habitación.
router.get('/:id', async (req, res) => {
  try {
    const habitacion = await Habitacion.findById(req.params.id).lean();
    if (!habitacion) {
      return res.status(404).json(noEncontrada);
    }
    res.status(200).json(serializar(habitacion));
  } catch (e) {
    responderError(res, e, 'Error al obtener la habitación');
  }
});

// POST /api/habitaciones: registra una habitación nueva de un tipo activo.
router.post('/', async (req, res) => {
  try {
    const { estado, ...datos } = await datosHabitacion(req.body);
    const nuevaHabitacion = new Habitacion(datos);
    const habitacionGuardada = await nuevaHabitacion.save();
    res.status(201).location(`/api/habitaciones/${habitacionGuardada._id}`).json(serializar(habitacionGuardada.toObject()));
  } catch (e) {
    responderError(res, e, 'Error al crear habitación');
  }
});

// PUT /api/habitaciones/:id: actualiza número, piso, tipo y estado de una habitación.
router.put('/:id', async (req, res) => {
  try {
    const habitacionActualizada = await Habitacion.findByIdAndUpdate(
      req.params.id,
      { $set: await datosHabitacion(req.body) },
      { new: true, runValidators: true }
    ).lean();
    if (!habitacionActualizada) {
      return res.status(404).json(noEncontrada);
    }
    res.status(200).json(serializar(habitacionActualizada));
  } catch (e) {
    responderError(res, e, 'Error al actualizar habitación');
  }
});

// DELETE /api/habitaciones/:id: elimina una habitación si no tiene reservaciones pendientes o confirmadas.
router.delete('/:id', async (req, res) => {
  try {
    const activa = await Reservacion.exists({ 'habitaciones.habitacion_id': req.params.id, estado: { $in: ['Pendiente', 'Confirmada'] } });
    if (activa) {
      throw new AppError('La habitación tiene reservaciones activas', 409, 'IN_USE');
    }
    const habitacionEliminada = await Habitacion.findByIdAndDelete(req.params.id);
    if (!habitacionEliminada) {
      return res.status(404).json(noEncontrada);
    }
    res.status(200).json({ _id: req.params.id, deleted: true });
  } catch (e) {
    responderError(res, e, 'Error al eliminar la habitación');
  }
});

module.exports = router;
