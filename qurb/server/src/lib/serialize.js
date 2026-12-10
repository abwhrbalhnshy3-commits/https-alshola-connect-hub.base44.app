const publicUser = (user) => ({
  id: user.id,
  name: user.name,
  username: user.username,
  about: user.about,
  color: user.color,
  lastSeen: user.lastSeen,
});

const messageView = (message) => ({
  id: message.id,
  conversationId: message.conversationId,
  senderId: message.senderId,
  body: message.body,
  createdAt: message.createdAt,
  readAt: message.readAt,
});

module.exports = { publicUser, messageView };
