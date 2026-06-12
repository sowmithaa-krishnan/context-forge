const { loadMessages } = require('./historyService');

/**
 * Implements persistent Memory Decay logic.
 * Loads history from Weaviate and keeps the latest 20 messages.
 */
async function applyMemoryDecay(client, sessionId) {
  // Load full history from Weaviate
  const fullHistory = await loadMessages(client, sessionId);
  const memoryBeforeDecay = [...fullHistory];
  
  // Requirement: Keep only the most recent 20 messages for context
  const memoryAfterDecay = fullHistory.slice(-20);

  console.log(`🧠 PERSISTENT MEMORY: Session ${sessionId} reduced from ${memoryBeforeDecay.length} to ${memoryAfterDecay.length}`);

  return {
    memoryBeforeDecay,
    memoryAfterDecay
  };
}

module.exports = { applyMemoryDecay };
