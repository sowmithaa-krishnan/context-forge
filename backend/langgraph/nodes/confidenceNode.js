/**
 * NODE: Confidence Scoring
 * Wraps: confidenceService.buildConfidenceFromPipeline
 */
const { buildConfidenceFromPipeline } = require('../../services/confidenceService');

async function confidenceNode(state) {
  const { finalChunks, rerankedDocuments, finalMemories, classification, verifiedConfidence, intent, emitEvent } = state;
  const start = Date.now();
  if (emitEvent) emitEvent('Confidence Scoring', 'running', start);

  const confidenceResult = buildConfidenceFromPipeline({
    finalChunks: finalChunks || [],
    rerankedDocuments: rerankedDocuments || [],
    finalMemories: finalMemories || [],
    classification: classification || {},
    verifiedConfidence: verifiedConfidence || 0,
    intent: intent || 'DOCUMENT_QUESTION'
  });

  if (emitEvent) {
    emitEvent('Confidence Scoring', 'completed', start, {
      confidence: confidenceResult.confidence,
      level: confidenceResult.level,
      breakdown: confidenceResult.breakdown
    });
  }

  return { confidenceResult };
}

module.exports = { confidenceNode };
