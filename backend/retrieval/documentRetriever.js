const { hybridRetrieve } = require('./hybridRetriever');
const { getRetrievalConfig } = require('../config/retrievalConfig');
const COLLECTIONS = require('../config/collections');

/**
 * Session-scoped document retrieval — prevents cross-session contamination.
 * Delegates to hybridRetriever (vector + BM25 + fusion).
 */
async function retrieveDocuments(client, sessionId, query, options = {}) {
  const cfg = getRetrievalConfig(options);
  const retrievalTopK = options.retrievalTopK ?? cfg.retrievalTopK;
  const topK = options.topK ?? retrievalTopK;

  try {
    const hybridOptions = {
      topK,
      vectorTopK: options.vectorTopK ?? retrievalTopK,
      bm25TopK: options.bm25TopK ?? retrievalTopK,
      weights: options.weights ?? { vector: cfg.vectorWeight, bm25: cfg.bm25Weight },
      strategy: options.strategy ?? cfg.fusionStrategy,
      retrievalMode: options.retrievalMode ?? 'hybrid',
      returnMetrics: options.returnMetrics ?? false
    };

    const result = await hybridRetrieve(client, sessionId, query, hybridOptions);

    if (hybridOptions.returnMetrics) {
      console.log(`📄 DOCUMENT HYBRID RETRIEVAL: ${result.results.length} chunks (session: ${(sessionId || 'global').slice(0, 8)}...)`);
      return result;
    }

    console.log(`📄 DOCUMENT HYBRID RETRIEVAL: ${result.length} chunks (session: ${(sessionId || 'global').slice(0, 8)}...)`);
    return result;
  } catch (err) {
    console.error('❌ Document retrieval error:', err);
    return options.returnMetrics ? { results: [], metrics: null } : [];
  }
}

function deduplicateChunks(chunks) {
  const seen = new Set();
  return chunks.filter(chunk => {
    const key = `${chunk.fileName}_${chunk.chunkIndex}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

async function hasDocumentsForSession(client, sessionId) {
  try {
    for (const name of [COLLECTIONS.DOCUMENTS, COLLECTIONS.LEGACY_DOCUMENTS]) {
      const col = client.collections.get(name);
      const result = await col.query.fetchObjects({
        filters: col.filter.byProperty('sessionId').equal(sessionId),
        limit: 1
      });
      if (result.objects.length > 0) return true;
    }
    return false;
  } catch {
    return false;
  }
}

module.exports = {
  retrieveDocuments,
  deduplicateChunks,
  hasDocumentsForSession
};
