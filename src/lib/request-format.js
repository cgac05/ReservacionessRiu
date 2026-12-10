function isApiRequest(req) {
  return /^\/api(?:\/|$)/i.test(req.path);
}

module.exports = { isApiRequest };
