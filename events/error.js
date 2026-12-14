module.exports = {
  name: 'error',
  once: false,
  execute(error, client, logger = console) {
    logger.error?.('Erreur Discord :', error);
  }
};