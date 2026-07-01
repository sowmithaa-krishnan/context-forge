/**
 * NODE: Memory Retrieval
 * Wraps: runParallelRetrieval (memory branch) with Phase 7 recovery
 */
const { runParallelRetrieval } = require('../../langchain/chains/parallelRetrievalChain');
const { retrieveDocuments, hasDocumentsForSession } = require('../../retrieval/documentRetriever');
const { getSessionSummaries } = require('../../services/conversationSummaryService');
const { withMemoryFallback } = require('../../services/recoveryService');

async function memoryRetrievalNode(state) {
  const { client, userId, sessionId, rewrittenQuery, retrievalPlan, emitEvent } = state;
  const start = Date.now();
  if (emitEvent) emitEvent('Memory Retrieval', 'running', start);

  const parallelResult = await withMemoryFallback(() =>
    runParallelRetrieval({
      client, userId, sessionId,
      query: rewrittenQuery,
      memoryEnabled: retrievalPlan.enableMemoryRetrieval,
      documentEnabled: false, // memory-only branch
      retrieveDocuments,
      retrievalOptions: {
        topK: retrievalPlan.retrievalTopK,
        retrievalTopK: retrievalPlan.retrievalTopK,
        retrievalMode: retrievalPlan.retrievalMode,
        strategy: retrievalPlan.fusionStrategy,
        weights: retrievalPlan.weights,
        returnMetrics: true
      }
    })
  );

  // Inject session summaries
  let sessionSummaries = [];
  try {
    sessionSummaries = await getSessionSummaries(client, userId);
  } catch (_) {}

  const summaryItems = sessionSummaries.map(s => ({
    uuid: s.uuid, content: s.content, importance: 8, priorityScore: 8,
    timestamp: s.timestamp, type: 'summary', retrieval_source: 'summary',
    retrieval_method: 'Summary Memory', similarityScore: 0.8
  }));

  const memResults = Array.isArray(parallelResult) ? [] : (parallelResult?.memoryResults || []);
  const memories = [...summaryItems, ...memResults];

  if (emitEvent) emitEvent('Memory Retrieval', 'completed', start, {
    count: memories.length, parallelEnabled: true
  });

  return { memoryResults: memories, parallelResult: parallelResult || {} };
}

module.exports = { memoryRetrievalNode };
