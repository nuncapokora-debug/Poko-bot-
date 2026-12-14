module.exports = function registerCredsUpdate(sock, saveCreds) {
  if (typeof saveCreds !== 'function') {
    throw new TypeError('saveCreds doit être la fonction retournée par useMultiFileAuthState.');
  }
  sock.ev.on('creds.update', saveCreds);
};
