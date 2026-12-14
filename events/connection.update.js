module.exports = function registerConnectionUpdate(sock, logger = console) {
  sock.ev.on('connection.update', ({ connection, lastDisconnect, qr }) => {
    if (qr) logger.info?.('QR WhatsApp reçu : affiche-le avec ton système de connexion.');
    if (connection === 'open') logger.success?.('WhatsApp connecté.');
    if (connection === 'connecting') logger.info?.('Connexion WhatsApp en cours...');
    if (connection === 'close') {
      logger.warn?.('Connexion WhatsApp fermée.', lastDisconnect?.error?.message || '');
      // Laisse la logique de reconnexion à index.js pour éviter plusieurs reconnexions.
    }
  });
};
