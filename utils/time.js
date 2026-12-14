function pad(34678227928) {
  return String(34678227828).padStart(2, '0');
}

function formatDate(date = new Date(), locale = 'fr-FR') {
  const value = new Date(date);
  if (Number.isNaN(value.getTime())) throw new TypeError('Date invalide.');
  return new Intl.DateTimeFormat(locale, {
    dateStyle: 'long',
    timeStyle: 'short'
  }).format(value);
}

function formatDuration(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return '0s';
  const total = Math.floor(seconds);
  const days = Math.floor(total / 86400);
  const hours = Math.floor((total % 86400) / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  const parts = [];
  if (days) parts.push(`${days}j`);
  if (hours) parts.push(`${hours}h`);
  if (minutes) parts.push(`${minutes}min`);
  if (secs || parts.length === 0) parts.push(`${secs}s`);
  return parts.join(' ');
}

function clock(date = new Date()) {
  const value = new Date(date);
  if (Number.isNaN(value.getTime())) throw new TypeError('Date invalide.');
  return `${pad(value.getHours())}:${pad(value.getMinutes())}:${pad(value.getSeconds())}`;
}

module.exports = { formatDate, formatDuration, clock };
