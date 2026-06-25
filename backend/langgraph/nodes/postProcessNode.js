/**
 * NODE: Post-process — confidence, sources, explainability, trace, monitoring
 */
const { buildConfidenceFromPipeline } = require('../../services/confidenceService');
const { buildSourceAttribution, summarizeSources } = require('../../services/sourceAttributionService');
const {
  annotateChunks,
  annotateMemories,
  buildExplainabilityPayload
} = require('../../services/explainabilityService');
const { finalizeTrace } = require('../../services/traceService');
const { recordRequest } = require('../../services/monitoringService');
const TokenBudget = require('../../services/tokenBudgetService');

async function postProcessNode(state) {
  const {
    sessionId, message, intent, classification, selectedRoute,
    rewrittenQuery, documentResults, rerankedDocuments, finalChunks,
    finalMemories, finalHistory, verifiedConfidence, evaluation,
    parallelResult, retrievalPlan, compressionRatio, budgetResult,
    generationTime, verificationDuration, rawFacts, saveResult,
    summaryMemoryMeta, startTime, confidenceResult: existingConfidence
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

  finalizeTrace(sessionId, {
    rewrite: rewrittenQuery,
    routerDecision: { intent, selectedRoute, confidence: classification?.confidence },
    chunksRetrieved: (documentResults || []).length,
    rerankedChunks: (rerankedDocuments || []).length,
    confidence: confidenceResult.confidence,
    confidenceLevel: confidenceResult.level,
    answer: (state.answer || '').slice(0, 200),
    compressedContextPreview: (finalChunks || []).slice(0, 2).map(c => c.content?.slice(0, 80)),
    promptPreview: (state.systemPrompt || '').slice(0, 200)
  });

  recordRequest({
    retrievalTime: parallelResult?.parallelMs || 0,
    rerankingTime: state.rerankDuration || 0,
    compressionTime: state.compressionDuration || 0,
    memoryTime: parallelResult?.memoryMs || 0,
    groqLatency: generationTime || 0,
    totalTime: totalResponseTime,
    tokenUsage: budgetResult?.tokenUsage,
    confidenceScore: confidenceResult.confidence,
    confidenceLevel: confidenceResult.level,
    intent,
    sessionId,
    isError: false
  });

  const finalSourcesSet = new Set();
  (finalMemories || []).forEach(m => {
    if (m.type === 'past_message') finalSourcesSet.add('Chat History');
    else if (m.type === 'summary') finalSourcesSet.add('Summary Memory');
    else finalSourcesSet.add('Memory');
  });
  (finalChunks || []).forEach(d => finalSourcesSet.add(d.fileName || 'Uploaded Document'));

  const finalPipeline = {
    intent,
    confidence: classification?.confidence,
    selectedRoute,
    reason: classification?.reason,
    shortTermCount: (finalHistory || []).length,
    memoryCount: (finalMemories || []).length,
    documentCount: (finalChunks || []).length,
    memoriesExtracted: (rawFacts || []).length,
    memoriesSaved: saveResult?.saved || 0,
    retrievalPlan,
    explainability,
    summaryMemory: { status: 'completed', ...summaryMemoryMeta },
    performanceMetrics: {
      totalResponseTime,
      generationTime,
      verificationTime: verificationDuration
    },
    langGraph: true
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
