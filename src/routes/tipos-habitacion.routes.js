const express = require('express');
const TipoHabitacion = require('../models/tipo-habitacion.model');
const Habitacion = require('../models/habitacion.model');
const { AppError, responderError } = require('../lib/errors');
const { serializar } = require('../lib/serializar');
const { toCents, fromCents } = require('../lib/dinero');

const router = express.Router();

// Toma solo los campos editables del tipo y los valida.
function datosTipo(body) {
  const nombre = String(body.nombre || '').trim();
  const descripcion = String(body.descripcion || '').trim();
  const capacidad = Number(body.capacidad);
  const precio = toCents(body.precio_por_noche, 'precio por noche');
  if (!nombre || nombre.length > 50 || descripcion.length > 200 || !Number.isInteger(capacidad) ||
      capacidad < 1 || capacidad > 20 || precio <= 0n || precio > 9999999999n) {
    throw new AppError('Revisa nombre, descripción, capacidad y precio del tipo de habitación', 400, 'INVALID_TYPE');
  }
  return { nombre, descripcion: descripcion || null, capacidad, precio_por_noche: fromCents(precio) };
}

const noEncontrado = { error: { code: 'ROOM_TYPE_NOT_FOUND', message: 'No se encontró el tipo de habitación' } };

// GET /api/tipos-habitacion: lista los tipos activos ordenados por nombre; ?todos=1 incluye los inactivos.
router.get('/', async (req, res) => {
  try {
    const filtro = req.query.todos === '1' ? {} : { activo: true };
    const tipos = await TipoHabitacion.find(filtro).sort({ nombre: 1 }).lean();
    res.status(200).json(serializar(tipos));
  } catch (e) {
    responderError(res, e, 'Error al obtener tipos de habitación');
  }
});

// GET /api/tipos-habitacion/:id: obtiene un tipo de habitación.
router.get('/:id', async (req, res) => {
  try {
    const tipo = await TipoHabitacion.findById(req.params.id).lean();
    if (!tipo) {
      return res.status(404).json(noEncontrado);
    }
    res.status(200).json(serializar(tipo));
  } catch (e) {
    responderError(res, e, 'Error al obtener el tipo de habitación');
  }
});

// POST /api/tipos-habitacion: registra un tipo de habitación nuevo, siempre como activo.
router.post('/', async (req, res) => {
  try {
    const nuevoTipo = new TipoHabitacion({ ...datosTipo(req.body), activo: true });
    const tipoGuardado = await nuevoTipo.save();
    res.status(201).location(`/api/tipos-habitacion/${tipoGuardado._id}`).json(serializar(tipoGuardado.toObject()));
  } catch (e) {
    responderError(res, e, 'Error al crear tipo de habitación');
  }
});

// PUT /api/tipos-habitacion/:id: actualiza un tipo y copia su nombre nuevo a las habitaciones de ese tipo.
router.put('/:id', async (req, res) => {
  try {
    const datos = datosTipo(req.body);
    if (req.body.activo !== undefined) {
      if (typeof req.body.activo !== 'boolean') throw new AppError('El indicador activo debe ser booleano', 400, 'INVALID_TYPE');
      datos.activo = req.body.activo;
    }
    const tipoActualizado = await TipoHabitacion.findByIdAndUpdate(
      req.params.id,
      { $set: datos },
      { new: true, runValidators: true }
    ).lean();
    if (!tipoActualizado) {
      return res.status(404).json(noEncontrado);
    }
    // Las habitaciones guardan una copia del nombre del tipo: se mantiene al día.
    await Habitacion.updateMany(
      { 'tipo.tipo_id': tipoActualizado._id },
      { $set: { 'tipo.nombre': tipoActualizado.nombre } }
    );
    res.status(200).json(serializar(tipoActualizado));
  } catch (e) {
    responderError(res, e, 'Error al actualizar tipo de habitación');
  }
});

// DELETE /api/tipos-habitacion/:id: elimina un tipo si ninguna habitación lo usa.
router.delete('/:id', async (req, res) => {
  try {
    if (await Habitacion.exists({ 'tipo.tipo_id': req.params.id })) {
      throw new AppError('El tipo está asignado a habitaciones', 409, 'IN_USE');
    }
    const tipoEliminado = await TipoHabitacion.findByIdAndDelete(req.params.id);
    if (!tipoEliminado) {
      return res.status(404).json(noEncontrado);
    }
    res.status(200).json({ _id: req.params.id, deleted: true });
  } catch (e) {
    responderError(res, e, 'Error al eliminar el tipo de habitación');
  }
});

module.exports = router;
