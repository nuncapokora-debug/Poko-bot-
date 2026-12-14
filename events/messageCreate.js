module.exports = {
  name: 'messageCreate',
  once: false,
  async execute(message, client, logger = console) {
    if (!message || message.author?.bot) return;

    // Les commandes préfixées peuvent être traitées ici ou dans ton handler de commandes.
    // Exemple : !ping
    if (message.content === '!ping') {
      await message.reply('🏓 Pong !');
    }
  }
};
