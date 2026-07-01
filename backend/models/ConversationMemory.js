const mongoose = require('mongoose');

const conversationMemorySchema = new mongoose.Schema({
  userId: { type: String, required: true, index: true },
  sessionId: { type: String }, // Optional, if global memory
  memoryType: { type: String, enum: ['short_term', 'long_term', 'summary'], required: true },
  content: { type: String, required: true },
  category: { type: String },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('ConversationMemory', conversationMemorySchema);
