const { handleMessage } = require('../lib/commands');

module.exports = async function onMessages(sock, payload) {
  const { messages, type } = payload;
  if (type !== 'notify') return;

  for (const msg of messages) {
    if (!msg.message || msg.key.fromMe) continue;

    const from = msg.key.remoteJid;
    const isGroup = from.endsWith('@g.us');
    const sender = isGroup ? msg.key.participant || msg.participant : from;
    const m = msg.message;
    const inner = m.ephemeralMessage?.message || m.viewOnceMessage?.message || m;
    const text =
      inner.conversation ||
      inner.extendedTextMessage?.text ||
      inner.imageMessage?.caption ||
      inner.videoMessage?.caption ||
      '';
    if (!text) continue;

    const context = inner.extendedTextMessage?.contextInfo || inner.imageMessage?.contextInfo || {};
    const mentioned = context.mentionedJid || [];
    const quotedParticipant = context.participant;
    const quoted = context.quotedMessage ? { id: context.stanzaId, participant: context.participant } : null;

    const reply = await handleMessage({
      sock, msg, from, isGroup, sender, text, mentioned, quoted, quotedParticipant,
      pushName: msg.pushName,
    });

    if (!reply) continue;
    try {
      if (reply.imageBuffer) await sock.sendMessage(from, { image: reply.imageBuffer, caption: reply.caption || '' }, { quoted: msg });
      else if (reply.image) await sock.sendMessage(from, { image: { url: reply.image }, caption: reply.caption || '' }, { quoted: msg });
      else await sock.sendMessage(from, { text: reply.text, mentions: reply.mentions || [] }, { quoted: msg });
    } catch (e) {
      console.error('Envoi impossible :', e.message);
    }
  }
};
