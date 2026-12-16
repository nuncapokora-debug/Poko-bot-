const fs = require('fs');
const path = require('path');

const DB_PATH = path.join(__dirname, '..', 'db.json');

function loadDb() {
  try {
    const db = JSON.parse(fs.readFileSync(DB_PATH, 'utf8'));
    db.users = db.users || {};
    db.owners = db.owners || [];
    db.banned = db.banned || [];
    db.warns = db.warns || {};
    db.settings = db.settings || {};
    db.notes = db.notes || [];
    db.filters = db.filters || [];
    db.reminders = db.reminders || [];
    db.stats = db.stats || { messages: 0 };
    return db;
  } catch (e) {
    return { users: {}, owners: [], banned: [], warns: {}, settings: {}, notes: [], filters: [], reminders: [], stats: { messages: 0 } };
  }
}

function saveDb(db) {
  fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2) + '\n');
}

module.exports = { loadDb, saveDb, DB_PATH };
