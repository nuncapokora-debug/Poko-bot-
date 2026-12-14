module.exports = function registerGroupsUpdate(sock, logger = console) {
  sock.ev.on('groups.update', updates => {
    for (const group of updates || []) {
      logger.info?.('Groupe WhatsApp mis à jour :', group.id || 'ID inconnu');
    }
  });
};
