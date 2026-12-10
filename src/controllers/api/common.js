const { serializar } = require('../../lib/serializar');

function sendJson(res, data) {
  return res.json(serializar(data));
}

function sendCreated(res, data, location) {
  return res.location(location).status(201).json(serializar(data));
}

module.exports = { sendJson, sendCreated };
