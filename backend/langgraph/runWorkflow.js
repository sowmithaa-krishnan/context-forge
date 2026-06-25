/**
 * Run the LangGraph RAG workflow with SSE streaming support.
 */
const { getCompiledWorkflow } = require('./workflow');
const { resolveRetrievalPlan } = require('../services/decisionEngine');

async function runRagWorkflow(ctx) {
  const {
    client,
    groq,
    body,
    res,
    emitEvent,
    traceId,
    classificationStartTime
  } = ctx;

  const { message, sessionId, userId = 'default-user' } = body;
  const graph = getCompiledWorkflow();

  const initialState = {
    client,
    groq,
    res,
    emitEvent,
    message,
    query: message,
    sessionId,
    userId,
    traceId,
    startTime: classificationStartTime
  };

  const config = {
    configurable: { thread_id: sessionId }
  };

  const result = await graph.invoke(initialState, config);

  // WEB_RETRIEVAL early exit (set by queryAnalysis before full pipeline)
  if (result.intent === 'WEB_RETRIEVAL') {
    return {
      earlyExit: 'WEB_RETRIEVAL',
      classification: result.classification,
      intent: result.intent
    };
  }

  // No documents for strict document mode
  if (result.strictDocumentMode && !result.hasDocs && !result.answer) {
    return {
      earlyExit: 'NO_DOCS',
      classification: result.classification,
      intent: result.intent,
      selectedRoute: result.selectedRoute
    };
  }

  return {
    earlyExit: null,
    answer: result.answer || '',
    evaluation: result.evaluation,
    verifiedConfidence: result.verifiedConfidence,
    confidence: result.confidenceResult?.level,
    confidenceScore: result.confidenceResult?.confidence,
    confidenceBreakdown: result.confidenceResult?.breakdown,
    sourceAttribution: result.sourceAttribution,
    sourceSummary: result.sourceSummary,
    sources: result.sources || [],
    traceId,
    pipeline: result.finalPipeline,
    classification: result.classification,
    intent: result.intent,
    selectedRoute: result.selectedRoute
  };
}

module.exports = { runRagWorkflow };
