module.exports = function registerGroupParticipantsUpdate(sock, logger = console) {
  sock.ev.on('group-participants.update', update => {
    logger.info?.(
      `Participants du groupe ${update.id} : ${update.action}`,
      (update.participants || []).join(', ')
    );
  });
};
