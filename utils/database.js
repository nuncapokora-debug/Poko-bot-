const fs = require('node:fs/promises');
const path = require('node:path');

const DEFAULT_DB_PATH = path.join(process.cwd(), 'db.json');

async function ensureFile(filePath = DEFAULT_DB_PATH) {
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  try {
    await fs.access(filePath);
  } catch {
    await fs.writeFile(filePath, '{}\n', 'utf8');
  }
  return filePath;
}

async function readDB(filePath = DEFAULT_DB_PATH) {
  await ensureFile(filePath);
  const raw = await fs.readFile(filePath, 'utf8');
  if (!raw.trim()) return {};
  try {
    const data = JSON.parse(raw);
    if (data === null || typeof data !== 'object' || Array.isArray(data)) {
      throw new Error('La base doit contenir un objet JSON.');
    }
    return data;
  } catch (error) {
    throw new Error(`Impossible de lire ${filePath}: ${error.message}`);
  }
}

async function writeDB(data, filePath = DEFAULT_DB_PATH) {
  if (data === null || typeof data !== 'object' || Array.isArray(data)) {
    throw new TypeError('writeDB attend un objet.');
  }
  await ensureFile(filePath);
  const tempPath = `${filePath}.tmp`;
  await fs.writeFile(tempPath, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
  await fs.rename(tempPath, filePath);
  return data;
}

async function updateDB(updater, filePath = DEFAULT_DB_PATH) {
  if (typeof updater !== 'function') throw new TypeError('updater doit être une fonction.');
  const data = await readDB(filePath);
  const updated = await updater(data);
  return writeDB(updated === undefined ? data : updated, filePath);
}

module.exports = { DEFAULT_DB_PATH, ensureFile, readDB, writeDB, updateDB };
