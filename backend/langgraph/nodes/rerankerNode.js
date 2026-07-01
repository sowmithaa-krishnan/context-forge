/**
 * NODE: Reranker
 * Wraps: reranker.rerankDocuments + rerankMemories with Phase 7 fallback
 */
const { rerankDocuments, rerankMemories } = require('../../retrieval/reranker');
const { withRerankerFallback } = require('../../services/recoveryService');

async function rerankerNode(state) {
  const { rewrittenQuery, documentResults, memoryResults, retrievalPlan, strictDocumentMode, emitEvent } = state;
  const start = Date.now();
  if (emitEvent) emitEvent('Reranking', 'running', start);

  const docs = documentResults || [];
  const mems = memoryResults || [];

  const rerankedMemories = rerankMemories(rewrittenQuery, mems, retrievalPlan.rerankTopK);
  const { results: rerankedDocuments, metrics: rerankMetrics } = await withRerankerFallback(
    () => rerankDocuments(
      rewrittenQuery,
      docs,
      strictDocumentMode ? retrievalPlan.rerankTopK : Math.min(3, retrievalPlan.rerankTopK)
    ),
    docs
  );

  if (emitEvent) emitEvent('Reranking', 'completed', start, {
    before: docs.length + mems.length,
    after: rerankedDocuments.length + rerankedMemories.length,
    topChunks: rerankedDocuments.slice(0, 3),
    rerankMetrics
  });

  return { rerankedDocuments, rerankedMemories, rerankMetrics };
}

module.exports = { rerankerNode };
