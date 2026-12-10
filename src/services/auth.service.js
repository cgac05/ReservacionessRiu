const { timingSafeEqual } = require('node:crypto');

const TEST_USERNAME = 'admin';
const TEST_PASSWORD = 'riu2026';

function equalSecret(candidate, expected) {
  const left = Buffer.from(String(candidate || ''));
  const right = Buffer.from(expected);
  return left.length === right.length && timingSafeEqual(left, right);
}

/**
 * Verifica el usuario y la contraseña de demostración.
 * @param {string} username Nombre ingresado.
 * @param {string} password Contraseña ingresada.
 * @returns {boolean} Indica si ambas credenciales coinciden.
 */
function authenticate(username, password) {
  const validUser = equalSecret(username, TEST_USERNAME);
  const validPassword = equalSecret(password, TEST_PASSWORD);
  return validUser && validPassword;
}

module.exports = { authenticate, TEST_USERNAME, TEST_PASSWORD };
