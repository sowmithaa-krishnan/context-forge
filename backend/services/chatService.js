const Session = require('../models/Session');
const Message = require('../models/Message');

async function createChat(userId, title = 'New Chat') {
  const sessionId = require('crypto').randomUUID();
  const session = await Session.create({
    sessionId,
    userId,
    name: title,
    createdAt: new Date(),
    updatedAt: new Date()
  });
  return session;
}

async function getChats(userId) {
  return await Session.find({ userId }).sort({ updatedAt: -1 });
}

async function getChatById(sessionId) {
  return await Session.findOne({ sessionId });
}

async function renameChat(sessionId, name) {
  return await Session.findOneAndUpdate({ sessionId }, { name, updatedAt: new Date() }, { new: true });
}

async function archiveChat(sessionId, archived) {
  return await Session.findOneAndUpdate({ sessionId }, { archived, updatedAt: new Date() }, { new: true });
}

async function pinChat(sessionId, pinned) {
  return await Session.findOneAndUpdate({ sessionId }, { pinned, updatedAt: new Date() }, { new: true });
}

async function deleteChat(sessionId) {
  await Session.findOneAndDelete({ sessionId });
  await Message.deleteMany({ sessionId });
  return true;
}

async function searchChats(userId, query) {
  // Simple text search on messages to find which sessions have this text
  const matchingMessages = await Message.find({ 
    content: { $regex: query, $options: 'i' } 
  }).lean();
  
  const sessionIds = [...new Set(matchingMessages.map(m => m.sessionId))];
  
  return await Session.find({
    $or: [
      { userId, sessionId: { $in: sessionIds } },
      { userId, name: { $regex: query, $options: 'i' } }
    ]
  }).sort({ updatedAt: -1 });
}

async function exportChat(sessionId) {
  const session = await Session.findOne({ sessionId });
  if (!session) throw new Error('Session not found');
  const messages = await Message.find({ sessionId }).sort({ timestamp: 1 });
  return { ...session.toObject(), messages: messages.map(m => m.toObject()) };
}

module.exports = {
  createChat,
  getChats,
  getChatById,
  renameChat,
  archiveChat,
  pinChat,
  deleteChat,
  searchChats,
  exportChat
};
