/**
 * SHORT-TERM MEMORY (Working Memory)
 * In-memory FIFO buffer per session — Redis-ready interface.
 * Fast path for immediate LLM context window.
 */

const DEFAULT_LIMIT = parseInt(process.env.SHORT_TERM_MEMORY_LIMIT || '20', 10);
const MIN_LIMIT = 10;

/** sessionId → Message[] */
const buffers = new Map();

function trimBuffer(messages, limit = DEFAULT_LIMIT) {
  const cap = Math.max(MIN_LIMIT, limit);
  if (messages.length <= cap) return messages;
  return messages.slice(-cap);
}

function pushMessage(sessionId, message, limit = DEFAULT_LIMIT) {
  const entry = {
    role: message.role,
    content: message.content,
    timestamp: message.timestamp || new Date().toISOString(),
    memoryFlag: message.memoryFlag || ''
  };

  const existing = buffers.get(sessionId) || [];
  const next = trimBuffer([...existing, entry], limit);
  buffers.set(sessionId, next);
  return next;
}

function getBuffer(sessionId) {
  return buffers.get(sessionId) || [];
}

async function hydrateFromStore(sessionId, loadFn, limit = DEFAULT_LIMIT) {
  if (buffers.has(sessionId) && buffers.get(sessionId).length > 0) {
    return getBuffer(sessionId);
  }

  const persisted = await loadFn(sessionId);
  const hydrated = trimBuffer(
    persisted.map(m => ({
      role: m.role,
      content: m.content,
      timestamp: m.timestamp,
      memoryFlag: m.memoryFlag || ''
    })),
    limit
  );
  buffers.set(sessionId, hydrated);
  return hydrated;
}

function clearBuffer(sessionId) {
  buffers.delete(sessionId);
}

function getWorkingContext(sessionId, limit = DEFAULT_LIMIT) {
  return getBuffer(sessionId).slice(-Math.max(MIN_LIMIT, limit));
}

module.exports = {
  DEFAULT_LIMIT,
  pushMessage,
  getBuffer,
  hydrateFromStore,
  clearBuffer,
  getWorkingContext,
  trimBuffer
};
