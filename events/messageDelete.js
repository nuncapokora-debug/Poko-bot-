module.exports = {
  name: 'messageDelete',
  once: false,
  async execute(message, client, logger = console) {
    if (message.author?.bot) return;
    logger.info?.(`Message supprimé dans ${message.guild?.name || 'DM'}`);
  }
};
