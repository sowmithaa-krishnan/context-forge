const MAX_CONTEXT_TOKENS = 12000;
const RESPONSE_BUFFER = 2000;
const AVAILABLE_CONTEXT = MAX_CONTEXT_TOKENS - RESPONSE_BUFFER;

const INTENT_ALLOCATION = {
  MEMORY_QUESTION: { memory: 0.45, retrieval: 0.25, history: 0.30 },
  DOCUMENT_QA: { memory: 0.10, retrieval: 0.70, history: 0.20 },
  DOCUMENT_QUESTION: { memory: 0.10, retrieval: 0.70, history: 0.20 },
  GENERAL_CHAT: { memory: 0.20, retrieval: 0.20, history: 0.60 },
  GREETING: { memory: 0.05, retrieval: 0.10, history: 0.85 },
  SMALL_TALK: { memory: 0.10, retrieval: 0.10, history: 0.80 }
};

function getTokenAllocation(intent = 'GENERAL_CHAT') {
  const normalized = (intent || '').toUpperCase();
  const allocation = INTENT_ALLOCATION[normalized] || INTENT_ALLOCATION.GENERAL_CHAT;

  const memoryBudget = Math.floor(AVAILABLE_CONTEXT * allocation.memory);
  const retrievalBudget = Math.floor(AVAILABLE_CONTEXT * allocation.retrieval);
  const historyBudget = Math.floor(AVAILABLE_CONTEXT * allocation.history);

  return {
    intent: normalized,
    availableContext: AVAILABLE_CONTEXT,
    responseReserve: RESPONSE_BUFFER,
    memoryBudget,
    retrievalBudget,
    historyBudget,
    memoryPercent: allocation.memory,
    retrievalPercent: allocation.retrieval,
    historyPercent: allocation.history
  };
}

function estimateTokens(text) {
  if (!text) return 0;
  return Math.max(1, Math.ceil(text.length / 4));
}

module.exports = {
  MAX_CONTEXT_TOKENS,
  RESPONSE_BUFFER,
  AVAILABLE_CONTEXT,
  getTokenAllocation,
  estimateTokens
};