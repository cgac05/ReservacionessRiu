const SUPPORTED_COUNTRY_CODES = new Set(['1', '34', '502', '501', '504', '503', '505', '506', '507', '57', '58', '593', '51', '56', '54', '55', '52']);

function normalizePhone(value) {
  return String(value || '').replace(/\D/g, '');
}

function isValidPhone(value) {
  return /^\d{7,10}$/.test(value);
}

function isValidCountryCode(value) {
  return SUPPORTED_COUNTRY_CODES.has(String(value || ''));
}

function formatPhone(value) {
  const digits = normalizePhone(value).slice(0, 10);
  if (digits.length <= 3) return digits;
  if (digits.length <= 6) return `${digits.slice(0, 3)} ${digits.slice(3)}`;
  return `${digits.slice(0, 3)} ${digits.slice(3, 6)} ${digits.slice(6)}`;
}

module.exports = { normalizePhone, isValidPhone, isValidCountryCode, formatPhone };
