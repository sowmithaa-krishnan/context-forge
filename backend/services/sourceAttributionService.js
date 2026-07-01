/**
 * SOURCE ATTRIBUTION SERVICE
 *
 * Builds structured source metadata from retrieved document chunks.
 * Stores per-session attribution data for GET /sources/:sessionId.
 *
 * Output per source:
 * { documentName, chunkId, retrievalScore, pageNumber, sessionId, retrievalMethod }
 */

// In-memory session → sources map with LRU-style eviction
const SESSION_SOURCES = new Map();
const MAX_SESSIONS = 200;

/**
 * Build structured source attribution objects from final document chunks.
 *
 * @param {Array} chunks - Final document chunks from the pipeline
 * @param {string} sessionId
 * @returns {Array} Structured source attribution array
 */
function buildSourceAttribution(chunks = [], sessionId = null) {
  const sources = chunks.map((chunk, index) => ({
    documentName: chunk.fileName || 'Unknown Document',
    chunkId: chunk.chunk_id ||
      `chunk_${index}_${(chunk.fileName || 'doc').replace(/[^a-z0-9]/gi, '_').slice(0, 20)}`,
    chunkIndex: chunk.chunkIndex ?? index,
    retrievalScore: parseFloat((chunk.similarityScore ?? chunk.fusedScore ?? 0).toFixed(4)),
    pageNumber: chunk.pageNumber || (typeof chunk.chunkIndex === 'number' ? `Chunk ${chunk.chunkIndex}` : 'Unknown'),
    retrievalMethod: chunk.retrieval_method || chunk.retrievalMethod || 'Hybrid',
    retrievalSource: chunk.retrieval_source || chunk.sources?.[0] || 'vector',
    sessionId,
    content_preview: typeof chunk.content === 'string'
      ? chunk.content.slice(0, 120) + (chunk.content.length > 120 ? '...' : '')
      : ''
  }));

  // Persist to session store
  if (sessionId) {
    storeSessionSources(sessionId, sources);
  }

  return sources;
}

/**
 * Store sources for a session (overwrites previous).
 */
function storeSessionSources(sessionId, sources) {
  // Evict oldest entry if at capacity
  if (SESSION_SOURCES.size >= MAX_SESSIONS) {
    const firstKey = SESSION_SOURCES.keys().next().value;
    SESSION_SOURCES.delete(firstKey);
  }
  SESSION_SOURCES.set(sessionId, {
    sources,
    updatedAt: new Date().toISOString()
  });
}

/**
 * Retrieve stored sources for a session.
 *
 * @param {string} sessionId
 * @returns {{ sources: Array, updatedAt: string } | null}
 */
function getSourcesForSession(sessionId) {
  return SESSION_SOURCES.get(sessionId) || null;
}

/**
 * Summarize source attribution (unique documents, score range).
 */
function summarizeSources(sources = []) {
  const uniqueDocs = [...new Set(sources.map(s => s.documentName))];
  const scores = sources.map(s => s.retrievalScore);
  return {
    uniqueDocuments: uniqueDocs,
    totalChunks: sources.length,
    scoreRange: scores.length
      ? { min: Math.min(...scores), max: Math.max(...scores) }
      : { min: 0, max: 0 }
  };
}

module.exports = {
  buildSourceAttribution,
  storeSessionSources,
  getSourcesForSession,
  summarizeSources
};
