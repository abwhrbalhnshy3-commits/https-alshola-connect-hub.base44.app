const publicUser = (user) => ({
  id: user.id,
  name: user.name,
  username: user.username,
  about: user.about,
  color: user.color,
  lastSeen: user.showLastSeen === false ? null : user.lastSeen,
});

const replyPreview = (message) =>
  message ? { id: message.id, senderId: message.senderId, body: message.body } : null;

const messageView = (message) => ({
  id: message.id,
  conversationId: message.conversationId,
  senderId: message.senderId,
  body: message.body,
  createdAt: message.createdAt,
  readAt: message.readAt,
  replyTo: replyPreview(message.replyTo),
});

module.exports = { publicUser, messageView, replyPreview };
