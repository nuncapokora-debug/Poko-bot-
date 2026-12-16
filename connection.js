const { DisconnectReason } = require('@whiskeysockets/baileys');
const qrcode = require('qrcode-terminal');
const config = require('../config');

module.exports = function onConnection({ update, start }) {
  const { connection, lastDisconnect, qr } = update;
  if (qr) {
    console.log('\nScanne ce QR code avec WhatsApp > Appareils connectes :\n');
    qrcode.generate(qr, { small: true });
  }
  if (connection === 'open') console.log(`${config.botName} connecte ✅`);
  if (connection === 'close') {
    const code = lastDisconnect?.error?.output?.statusCode;
    const reconnect = code !== DisconnectReason.loggedOut;
    console.log(`Deconnecte (${code})` + (reconnect ? ' -> reconnexion' : ' -> session fermee'));
    if (reconnect) start();
  }
};
