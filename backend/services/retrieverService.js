const { hybridRetrieve } = require('../retrieval/hybridRetriever');
const { getRetrievalConfig } = require('../config/retrievalConfig');

/**
 * Unified retrieval entry point — delegates to hybridRetriever (production path).
 * Replaces legacy Weaviate-native hybrid against LearningDocuments.
 */
async function retrieve(client, query, sessionId = null, _activeFile = null, options = {}) {
  const cfg = getRetrievalConfig(options);
  const {
    alpha = cfg.vectorWeight,
    limit = cfg.retrievalTopK,
    strategy = cfg.fusionStrategy,
    retrievalMode = options.retrievalMode || 'hybrid',
    minScore = cfg.minFusedScore
  } = options;

  try {
    const results = await hybridRetrieve(client, sessionId, query, {
      topK: limit,
      vectorTopK: limit,
      bm25TopK: limit,
      weights: { vector: alpha, bm25: 1 - alpha },
      strategy,
      retrievalMode
    });

    return results
      .filter(c => (c.similarityScore ?? 0) >= minScore)
      .map(c => ({
        content: c.content,
        fileName: c.fileName,
        chunkIndex: c.chunkIndex,
        sessionId: c.sessionId,
        denseScore: c.sources?.includes('vector') ? c.similarityScore : 0,
        keywordScore: c.sources?.includes('bm25') ? c.similarityScore : 0,
        hybridScore: c.similarityScore,
        similarityScore: c.similarityScore
      }));
  } catch (err) {
    console.error('❌ RETRIEVER ERROR:', err);
    return [];
  }
}

module.exports = { retrieve };
