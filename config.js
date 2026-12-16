const fs = require('fs');
const path = require('path');

const raw = JSON.parse(fs.readFileSync(path.join(__dirname, 'config.json'), 'utf8'));

module.exports = {
  ...raw,
  botName: process.env.BOT_NAME || raw.botName,
  prefix: process.env.BOT_PREFIX || raw.prefix,
  ownerNumber: process.env.BOT_OWNER || raw.ownerNumber,
  save(next) {
    Object.assign(raw, next);
    fs.writeFileSync(path.join(__dirname, 'config.json'), JSON.stringify(raw, null, 2) + '\n');
    Object.assign(this, next);
  },
};
