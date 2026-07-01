const { detectGlobalMemoryIntent } = require('./decisionEngine');

/**
 * Resolves whether GLOBAL MEMORY MODE should be active.
 * Triggers on MEMORY_QUESTION intent or memory-related query phrases.
 */
function resolveGlobalMemoryMode(classification, message) {
  const keywordHit = detectGlobalMemoryIntent(message);
  const intentHit = classification.intent === 'MEMORY_QUESTION';

  const isGlobalMemory =
    classification.globalMemory === true ||
    intentHit ||
    keywordHit;

  return {
    isGlobalMemory,
    forceMemoryRetrieval: isGlobalMemory,
    trigger: intentHit ? 'intent' : keywordHit ? 'keyword' : classification.globalMemory ? 'flag' : 'none'
  };
}

module.exports = { resolveGlobalMemoryMode };
