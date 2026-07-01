const mongoose = require('mongoose');

const messageSchema = new mongoose.Schema({
  messageId: { type: String, required: true, unique: true },
  sessionId: { type: String, required: true, index: true },
  role: { type: String, enum: ['user', 'assistant', 'system', 'tool'], required: true },
  content: { type: String, required: true },
  timestamp: { type: Date, default: Date.now },
  
  // Metadata & Tool results
  metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
  toolCalls: { type: mongoose.Schema.Types.Mixed, default: [] }
});

module.exports = mongoose.model('Message', messageSchema);
