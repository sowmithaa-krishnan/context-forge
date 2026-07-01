/**
 * NODE: Hybrid Retrieval
 * Wraps: hybridRetriever with Phase 7 BM25 fallback
 */
const { hybridRetrieve } = require('../../retrieval/hybridRetriever');
const { bm25Retrieve } = require('../../retrieval/bm25RetrieverAdapter');
const { withVectorFallback } = require('../../services/recoveryService');

async function hybridRetrievalNode(state) {
  const { client, sessionId, rewrittenQuery, retrievalPlan, emitEvent } = state;
  const start = Date.now();
  if (emitEvent) emitEvent('Hybrid Retrieval', 'running', start);

  const results = await withVectorFallback(
    () => hybridRetrieve(client, sessionId, rewrittenQuery, {
      retrievalTopK: retrievalPlan.retrievalTopK,
      topK: retrievalPlan.retrievalTopK,
      strategy: retrievalPlan.fusionStrategy,
      weights: retrievalPlan.weights,
      retrievalMode: retrievalPlan.retrievalMode,
      returnMetrics: false
    }),
    () => bm25Retrieve(client, sessionId, rewrittenQuery, { topK: retrievalPlan.retrievalTopK })
  );

  if (emitEvent) emitEvent('Hybrid Retrieval', 'completed', start, {
    candidates: results.length,
    sources: [...new Set(results.map(d => d.fileName))]
  });

  return { documentResults: results };
}

module.exports = { hybridRetrievalNode };
