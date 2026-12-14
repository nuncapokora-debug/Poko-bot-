const crypto = require('node:crypto');

const sleep = (ms) => new Promise(resolve => setTimeout(resolve, Math.max(0, ms)));

function randomInt(min, max) {
  if (!Number.isInteger(min) || !Number.isInteger(max) || max < min) {
    throw new TypeError('randomInt attend deux entiers valides (min, max).');
  }
  return crypto.randomInt(min, max + 1);
}

function pickRandom(items) {
  if (!Array.isArray(items) || items.length === 0) return null;
  return items[randomInt(0, items.length - 1)];
}

function chunkArray(items, size) {
  if (!Array.isArray(items) || !Number.isInteger(size) || size < 1) {
    throw new TypeError('chunkArray attend un tableau et une taille positive.');
  }
  const result = [];
  for (let i = 0; i < items.length; i += size) result.push(items.slice(i, i + size));
  return result;
}

function isEmpty(value) {
  return value === null || value === undefined ||
    (typeof value === 'string' && value.trim() === '') ||
    (Array.isArray(value) && value.length === 0);
}

module.exports = { sleep, randomInt, pickRandom, chunkArray, isEmpty };
