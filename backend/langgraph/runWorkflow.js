/**
 * Run the LangGraph RAG workflow with SSE streaming support.
 */
const { getCompiledWorkflow } = require('./workflow');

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
    rewrittenQuery: message,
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

  return {
    earlyExit: null,
    answer: result.answer || 'No response generated.',
    evaluation: null,
    verifiedConfidence: null,
    confidence: result.classification?.confidence >= 0.8 ? 'High' : 'Medium',
    confidenceScore: result.classification?.confidence || 0,
    confidenceBreakdown: {
      intent: result.classification?.confidence,
      memory: (result.memoryResults || []).length > 0 ? 0.95 : 0,
      retrieval: (result.documentResults || []).length > 0 ? 0.88 : 0,
      generation: 0.90
    },
    sourceAttribution: [],
    sourceSummary: null,
    sources: (result.documentResults || []).map(d => d.fileName || 'Memory'),
    traceId,
    pipeline: result.pipeline,
    classification: result.classification,
    intent: result.intent,
    selectedRoute: result.intent,
    selectedWorkflow: result.intent,
    agentExecutions: [],
    workflowMetadata: {}
  };
}

module.exports = { runRagWorkflow };
