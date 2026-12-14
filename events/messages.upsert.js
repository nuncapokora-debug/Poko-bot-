module.exports = function registerMessagesUpsert(sock, onMessage, logger = console) {
  if (typeof onMessage !== 'function') {
    throw new TypeError('onMessage doit être une fonction.');
  }

  sock.ev.on('messages.upsert', async ({ messages, type }) => {
    if (type !== 'notify') return;

    for (const message of messages || []) {
      if (!message.message || message.key?.fromMe) continue;

      try {
        await onMessage(message, sock);
      } catch (error) {
        logger.error?.('Erreur pendant le traitement du message WhatsApp :', error);
      }
    }
  });
};
