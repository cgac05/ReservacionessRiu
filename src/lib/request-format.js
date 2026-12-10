function isApiRequest(req) {
  return /^\/api(?:\/|$)/i.test(req.path);
}

function isHtmlForm(req) {
  return req.is('application/x-www-form-urlencoded')
    && req.accepts(['html', 'json']) !== 'json';
}

module.exports = { isApiRequest, isHtmlForm };
