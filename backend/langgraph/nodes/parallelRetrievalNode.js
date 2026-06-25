/**
 * NODE: Parallel Retrieval (Memory + Documents)
 * Wraps: parallelRetrievalChain + memory dedup + summary injection
 */
const { runParallelRetrieval } = require('../../langchain/chains/parallelRetrievalChain');
const { retrieveDocuments, hasDocumentsForSession } = require('../../retrieval/documentRetriever');
const { getSessionSummaries } = require('../../services/conversationSummaryService');

function dedupeMemories(candidates) {
  const deduped = [];
  const seen = new Set();
  for (const item of candidates) {
    const normalized = item.content.toLowerCase().trim().replace(/\s+/g, ' ');
    if (seen.has(normalized)) continue;
    seen.add(normalized);
    if (item.type === 'past_message') {
      item.content = `In a past conversation, ${item.role === 'user' ? 'User' : 'Assistant'} said: "${item.content}"`;
    }
    deduped.push(item);
  }
  return deduped;
}

async function parallelRetrievalNode(state) {
  const {
    client, userId, sessionId, rewrittenQuery, retrievalPlan, emitEvent
  } = state;
  const start = Date.now();

  const memoryEnabled = retrievalPlan?.enableMemoryRetrieval;
  const documentEnabled = retrievalPlan?.enableDocumentRetrieval;

  let hasDocs = false;
  if (documentEnabled) {
    hasDocs = await hasDocumentsForSession(client, sessionId);
  }

  if (emitEvent) {
    emitEvent('Memory Retrieval', 'running', start);
    emitEvent('Hybrid Retrieval', 'running', start);
  }

  const parallelResult = await runParallelRetrieval({
    client,
    userId,
    sessionId,
    query: rewrittenQuery,
    memoryEnabled,
    documentEnabled: documentEnabled && hasDocs,
    retrieveDocuments,
    retrievalOptions: {
      topK: retrievalPlan.retrievalTopK,
      retrievalTopK: retrievalPlan.retrievalTopK,
      retrievalMode: retrievalPlan.retrievalMode,
      strategy: retrievalPlan.fusionStrategy,
      weights: retrievalPlan.weights,
      returnMetrics: true
    }
  });

  let sessionSummaries = [];
  if (memoryEnabled) {
    try {
      sessionSummaries = await getSessionSummaries(client, userId);
      if (sessionSummaries.length > 0) {
        const summaryItems = sessionSummaries.map(s => ({
          uuid: s.uuid,
          content: s.content,
          importance: 8,
          priorityScore: 8,
          timestamp: s.timestamp,
          type: 'summary',
          retrieval_source: 'summary',
          retrieval_method: 'Summary Memory',
          similarityScore: 0.8
        }));
        parallelResult.memoryResults = [...summaryItems, ...(parallelResult.memoryResults || [])];
      }
    } catch (err) {
      console.error('⚠️ Summary injection failed:', err.message);
    }
  }

  const combined = [];
  (parallelResult.memoryResults || []).forEach(m => {
    combined.push({
      uuid: m.uuid,
      content: m.content,
      importance: m.importance,
      priorityScore: m.priorityScore || 5,
      timestamp: m.timestamp,
      type: m.type || 'memory',
      similarityScore: m.similarityScore,
      retrieval_source: m.retrieval_source || 'memory',
      retrieval_method: m.retrieval_method || 'Vector Memory'
    });
  });
  (parallelResult.pastMessages || []).forEach(msg => {
    combined.push({
      uuid: msg.uuid,
      content: msg.content,
      importance: 5,
      priorityScore: 5,
      timestamp: msg.timestamp,
      type: 'past_message',
      role: msg.role,
      sessionId: msg.sessionId,
      similarityScore: msg.similarityScore,
      retrieval_source: 'memory',
      retrieval_method: 'Cross-Session Search'
    });
  });

  const dedupedMemories = dedupeMemories(combined);
  const rawDocResults = parallelResult.documentResults || [];

  if (emitEvent) {
    emitEvent('Memory Retrieval', 'completed', start, {
      count: dedupedMemories.length,
      memories: dedupedMemories,
      parallelEnabled: true,
      branchMs: parallelResult.memoryMs,
      lcComponent: 'RunnableParallel | WeaviateChatMessageHistory'
    });
    emitEvent('Hybrid Retrieval', 'completed', start, {
      candidates: rawDocResults.length,
      sources: [...new Set(rawDocResults.map(d => d.fileName))],
      timeMs: parallelResult.documentMs,
      scores: rawDocResults.map(d => d.similarityScore),
      parallelEnabled: true,
      branchMs: parallelResult.documentMs,
      retrievalMetrics: parallelResult.documentRetrievalMetrics,
      retrievalPlan: {
        mode: retrievalPlan.retrievalMode,
        fusion: retrievalPlan.fusionStrategy,
        topK: retrievalPlan.retrievalTopK
      },
      lcComponent: 'RunnableParallel | hybridRetriever'
    });
    emitEvent('Parallel Retrieval', 'completed', start, {
      parallelEnabled: true,
      parallelMs: parallelResult.parallelMs,
      memoryMs: parallelResult.memoryMs,
      documentMs: parallelResult.documentMs,
      estimatedSequentialMs: parallelResult.estimatedSequentialMs,
      latencyReductionMs: parallelResult.latencyReductionMs,
      latencyReductionPct: parallelResult.latencyReductionPct,
      lcComponent: 'RunnableParallel'
    });
  }

  return {
    memoryResults: dedupedMemories,
    documentResults: rawDocResults,
    parallelResult,
    hasDocs,
    sessionSummaries
  };
}

module.exports = { parallelRetrievalNode };
