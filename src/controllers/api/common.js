const { serializar } = require('../../lib/serializar');
const { isHtmlForm } = require('../../lib/request-format');

function sendJson(res, data) {
  return res.json(serializar(data));
}

function sendCreated(req, res, data, location, redirect) {
  res.vary('Accept');
  if (isHtmlForm(req)) return res.redirect(redirect);
  return res.location(location).status(201).json(serializar(data));
}

function sendUpdated(req, res, data, redirect) {
  if (req.method === 'POST') {
    res.vary('Accept');
    if (isHtmlForm(req)) return res.redirect(redirect);
  }
  return sendJson(res, data);
}

module.exports = { sendJson, sendCreated, sendUpdated };
