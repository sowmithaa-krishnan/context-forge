const mongoose = require('mongoose');

const agentExecutionSchema = new mongoose.Schema({
  executionId: { type: String, required: true, unique: true },
  sessionId: { type: String, required: true, index: true },
  messageId: { type: String }, // Links to the Assistant Message
  
  intent: { type: String },
  totalResponseTime: { type: Number }, // ms
  
  nodesExecuted: [{
    nodeName: String,
    status: String,
    latency: Number,
    details: mongoose.Schema.Types.Mixed
  }],
  
  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('AgentExecution', agentExecutionSchema);
