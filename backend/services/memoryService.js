const { runMemoryPipeline } = require('./memoryPipelineService');

/** Backward-compatible wrapper around the 3-layer pipeline */
async function applyMemoryDecay(client, sessionId, userId, userQuery = '', isGlobalMemory = false) {
  return runMemoryPipeline(client, {
    userId,
    sessionId,
    query: userQuery,
    isGlobalMemory,
    topK: isGlobalMemory ? 10 : 8
  });
}

module.exports = { applyMemoryDecay, runMemoryPipeline };
