const { formatPhone } = require('./format');

function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

function isValidPhone(value) {
  const phone = formatPhone(value);
  return /^\+?\d{7,15}$/.test(phone);
}

function isValidUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

function isValidPrefix(value) {
  return typeof value === 'string' && /^[!./#$%&?_-]$/.test(value);
}

module.exports = { isNonEmptyString, isValidPhone, isValidUrl, isValidPrefix };
