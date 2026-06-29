/**
 * NODE: Post-process — confidence, sources, explainability, trace, monitoring
 */
const { buildConfidenceFromPipeline } = require('../../services/confidenceService');
const { buildSourceAttribution, summarizeSources } = require('../../services/sourceAttributionService');
const {
  annotateChunks,
  annotateMemories,
  buildExplainabilityPayload,
  buildFullPipelineTrace
} = require('../../services/explainabilityService');
const { finalizeTrace, updateTraceSummary } = require('../../services/traceService');
const { recordRequest } = require('../../services/monitoringService');
const TokenBudget = require('../../services/tokenBudgetService');

async function postProcessNode(state) {
  const {
    sessionId, message, intent, classification, selectedRoute,
    rewrittenQuery, documentResults, rerankedDocuments, finalChunks,
    finalMemories, finalHistory, verifiedConfidence, evaluation,
    parallelResult, retrievalPlan, compressionRatio, budgetResult,
    generationTime, verificationDuration, rawFacts, saveResult,
    summaryMemoryMeta, startTime, confidenceResult: existingConfidence,
    client // Task 5: Pass Weaviate client
  } = state;

  const confidenceResult = existingConfidence || buildConfidenceFromPipeline({
    finalChunks: finalChunks || [],
    rerankedDocuments: rerankedDocuments || [],
    finalMemories: finalMemories || [],
    classification: classification || {},
    verifiedConfidence: verifiedConfidence || 0,
    intent
  });

  const sourceAttribution = state.sourceAttribution || buildSourceAttribution(finalChunks || [], sessionId);
  const sourceSummary = state.sourceSummary || summarizeSources(sourceAttribution);
  const explainability = state.explainability || buildExplainabilityPayload(
    annotateChunks(finalChunks || []),
    annotateMemories(finalMemories || [])
  );

  const totalResponseTime = Date.now() - (startTime || Date.now());

  // Task 5: Persistent Trace (Async Dual-Write)
  await finalizeTrace(sessionId, {
    rewrite: rewrittenQuery,
    routerDecision: { intent, selectedRoute, confidence: classification?.confidence },
    chunksRetrieved: (documentResults || []).length,
    rerankedChunks: (rerankedDocuments || []).length,
    confidence: confidenceResult.confidence,
    confidenceLevel: confidenceResult.level,
    answer: (state.answer || '').slice(0, 200),
    performance: {
      totalTime: totalResponseTime,
      generationTime,
      verificationTime: verificationDuration
    },
    tokenUsage: budgetResult?.tokenUsage
  }, client);

  // Task 5 & 11: Persistent Monitoring (Async Dual-Write)
  await recordRequest({
    latencies: {
      total: totalResponseTime,
      retrieval: parallelResult?.parallelMs || 0,
      reranking: state.rerankDuration || 0,
      compression: state.compressionDuration || 0,
      memory: parallelResult?.memoryMs || 0,
      groq: generationTime || 0
    },
    tokenUsage: budgetResult?.tokenUsage || {},
    confidenceScore: confidenceResult.confidence,
    confidenceLevel: confidenceResult.level,
    intent,
    sessionId,
    isError: false
  }, client);

  const finalSourcesSet = new Set();
  (finalMemories || []).forEach(m => {
    if (m.type === 'past_message') finalSourcesSet.add('Chat History');
    else if (m.type === 'summary') finalSourcesSet.add('Summary');
    else finalSourcesSet.add('Memory');
  });
  (finalChunks || []).forEach(d => finalSourcesSet.add(d.fileName || 'Uploaded Doc'));

  const finalPipeline = {
    intent,
    confidence: classification?.confidence,
    selectedRoute,
    retrievalPlan,
    explainability,
    sourceSummary,
    performanceMetrics: { totalResponseTime, generationTime },
    langGraph: true,
    selectedWorkflow: state.selectedWorkflow,
    agentExecutions: state.agentExecutions || [],
    workflowMetadata: state.workflowMetadata || {}
  };

  return {
    confidenceResult,
    sourceAttribution,
    sourceSummary,
    explainability,
    sources: Array.from(finalSourcesSet),
    finalPipeline,
    totalResponseTime
  };
}

module.exports = { postProcessNode };
