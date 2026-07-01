const mongoose = require('mongoose');

const logSchema = new mongoose.Schema({
  requestId: { type: String },
  sessionId: { type: String, index: true },
  endpoint: { type: String },
  requestPayload: { type: mongoose.Schema.Types.Mixed },
  latency: { type: Number },
  cost: { type: Number },
  tokens: {
    promptTokens: Number,
    completionTokens: Number,
    totalTokens: Number
  },
  errors: { type: mongoose.Schema.Types.Mixed },
  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('RequestLog', logSchema);
