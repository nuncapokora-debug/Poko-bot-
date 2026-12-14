module.exports = {
  name: 'guildCreate',
  once: false,
  execute(guild, client, logger = console) {
    logger.success?.(`Bot ajouté au serveur : ${guild.name}`);
  }
};
