const publicUser = (user) => ({
  id: user.id,
  name: user.name,
  username: user.username,
  about: user.about,
  color: user.color,
  lastSeen: user.showLastSeen === false ? null : user.lastSeen,
});

const VOICE_BODY = '🎤 رسالة صوتية';

const replyPreview = (message) =>
  message
    ? {
        id: message.id,
        senderId: message.senderId,
        body: message.type === 'voice' ? VOICE_BODY : message.body,
        type: message.type || 'text',
        duration: message.duration ?? null,
      }
    : null;

const messageView = (message) => ({
  id: message.id,
  conversationId: message.conversationId,
  senderId: message.senderId,
  body: message.type === 'voice' ? VOICE_BODY : message.body,
  type: message.type || 'text',
  mediaUrl: message.mediaUrl || null,
  duration: message.duration ?? null,
  createdAt: message.createdAt,
  readAt: message.readAt,
  replyTo: replyPreview(message.replyTo),
});

module.exports = { publicUser, messageView, replyPreview, VOICE_BODY };
