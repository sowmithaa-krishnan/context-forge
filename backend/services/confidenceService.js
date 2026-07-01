/**
 * CONFIDENCE SERVICE
 *
 * Multi-signal confidence scoring system.
 * Combines retrieval score, reranker score, memory score,
 * rewrite confidence, and verified confidence from the evaluator chain.
 *
 * Output: { confidence: 0.0-1.0, level: "High"|"Medium"|"Low", breakdown: {...} }
 */

const WEIGHTS = {
  retrievalScore: 0.30,     // Highest retrieval similarity score
  rerankerScore: 0.25,      // Reranker cross-encoder score
  memoryScore: 0.15,        // Memory retrieval similarity
  rewriteConfidence: 0.10,  // Intent classification confidence
  verifiedConfidence: 0.20  // Evaluator chain output (0-100 → normalized)
};

const THRESHOLDS = {
  HIGH: 0.65,
  MEDIUM: 0.40
};

/**
 * Compute a multi-signal confidence score.
 *
 * @param {object} signals
 *   @param {number} signals.retrievalScore      - Highest doc similarity score (0-1)
 *   @param {number} signals.rerankerScore       - Best reranker score (0-1), optional
 *   @param {number} signals.memoryScore         - Best memory similarity score (0-1), optional
 *   @param {number} signals.rewriteConfidence   - Intent classification confidence (0-1)
 *   @param {number} signals.verifiedConfidence  - Evaluator chain confidence (0-100)
 *   @param {string} signals.intent              - Current intent for override logic
 * @returns {{ confidence: number, level: string, breakdown: object }}
 */
function computeConfidence(signals = {}) {
  const {
    retrievalScore = 0,
    rerankerScore = null,
    memoryScore = 0,
    rewriteConfidence = 0.5,
    verifiedConfidence = 0,
    intent = 'DOCUMENT_QUESTION'
  } = signals;

  // Normalize verifiedConfidence from 0-100 to 0-1
  const normVerified = Math.min(verifiedConfidence / 100, 1);

  // Use reranker score if available, otherwise fall back to retrieval score
  const effectiveReranker = rerankerScore !== null ? rerankerScore : retrievalScore;

  // Override for intents that don't use retrieval
  if (intent === 'GREETING') {
    return {
      confidence: 0.95,
      level: 'High',
      breakdown: {
        retrievalScore: 0,
        rerankerScore: 0,
        memoryScore: 0,
        rewriteConfidence,
        verifiedConfidence: normVerified,
        intentOverride: 'GREETING — high confidence by default'
      }
    };
  }

  if (intent === 'SMALL_TALK') {
    return {
      confidence: 0.75,
      level: 'High',
      breakdown: {
        retrievalScore: 0,
        rerankerScore: 0,
        memoryScore: 0,
        rewriteConfidence,
        verifiedConfidence: normVerified,
        intentOverride: 'SMALL_TALK — medium-high confidence by default'
      }
    };
  }

  // Weighted score computation
  const score =
    retrievalScore   * WEIGHTS.retrievalScore +
    effectiveReranker * WEIGHTS.rerankerScore +
    memoryScore      * WEIGHTS.memoryScore +
    rewriteConfidence * WEIGHTS.rewriteConfidence +
    normVerified     * WEIGHTS.verifiedConfidence;

  // Clamp to [0, 1]
  const confidence = Math.min(Math.max(parseFloat(score.toFixed(4)), 0), 1);

  let level = 'Low';
  if (confidence >= THRESHOLDS.HIGH) level = 'High';
  else if (confidence >= THRESHOLDS.MEDIUM) level = 'Medium';

  return {
    confidence,
    level,
    breakdown: {
      retrievalScore: parseFloat(retrievalScore.toFixed(4)),
      rerankerScore: parseFloat(effectiveReranker.toFixed(4)),
      memoryScore: parseFloat(memoryScore.toFixed(4)),
      rewriteConfidence: parseFloat(rewriteConfidence.toFixed(4)),
      verifiedConfidence: parseFloat(normVerified.toFixed(4)),
      weights: WEIGHTS
    }
  };
}

/**
 * Extract the highest similarity score from a list of retrieved documents or memories.
 * @param {Array} items - Array with { similarityScore } or { score }
 * @returns {number}
 */
function extractMaxScore(items = []) {
  if (!items.length) return 0;
  return Math.max(...items.map(i => i.similarityScore ?? i.score ?? 0));
}

/**
 * Build a confidence result from the full pipeline state.
 * Convenience wrapper for chatRoute.js.
 *
 * @param {object} pipelineState - pipeline intermediate data
 * @returns {{ confidence: number, level: string, breakdown: object }}
 */
function buildConfidenceFromPipeline(pipelineState = {}) {
  const {
    finalChunks = [],
    rerankedDocuments = [],
    finalMemories = [],
    classification = {},
    verifiedConfidence = 0,
    intent = 'DOCUMENT_QUESTION'
  } = pipelineState;

  const retrievalScore = extractMaxScore(finalChunks);
  const rerankerScore = extractMaxScore(rerankedDocuments);
  const memoryScore = extractMaxScore(finalMemories);
  const rewriteConfidence = classification.confidence ?? 0.5;

  return computeConfidence({
    retrievalScore,
    rerankerScore,
    memoryScore,
    rewriteConfidence,
    verifiedConfidence,
    intent
  });
}

module.exports = {
  computeConfidence,
  buildConfidenceFromPipeline,
  extractMaxScore,
  THRESHOLDS,
  WEIGHTS
};
