const { serializar } = require('../../lib/serializar');

/**
 * Serializa los datos de la API y envía la respuesta JSON.
 * @param {import('express').Response} res Respuesta de Express.
 * @param {*} data Datos que se enviarán.
 * @returns {import('express').Response} Respuesta JSON.
 */
function sendJson(res, data) {
  return res.json(serializar(data));
}

/**
 * Devuelve el recurso creado con estado 201 y su ubicación.
 * @param {import('express').Response} res Respuesta de Express.
 * @param {*} data Recurso creado.
 * @param {string} location Ruta del recurso.
 * @returns {import('express').Response} Respuesta JSON de alta.
 */
function sendCreated(res, data, location) {
  return res.location(location).status(201).json(serializar(data));
}

module.exports = { sendJson, sendCreated };
