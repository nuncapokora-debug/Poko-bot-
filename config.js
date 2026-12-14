const fs = require('fs');
const path = require('path');

const raw = JSON.parse(fs.readFileSync(path.join(__dirname, 'config.json'), 'utf8'));

module.exports = {
  ...raw,
  botName: process.env.BOT_NAME || raw.botName,
  prefix: process.env.BOT_PREFIX || raw.prefix,
  ownerNumber: process.env.BOT_OWNER || raw.ownerNumber,
};
