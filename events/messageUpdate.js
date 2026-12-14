module.exports = {
  name: 'messageUpdate',
  once: false,
  async execute(oldMessage, newMessage, client, logger = console) {
    if (newMessage.author?.bot) return;
    if (oldMessage.content === newMessage.content) return;
    logger.info?.(`Message modifié dans ${newMessage.guild?.name || 'DM'}`);
  }
};
