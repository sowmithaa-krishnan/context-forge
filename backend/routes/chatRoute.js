const { runRagWorkflow } = require('../langgraph/runWorkflow');
const {
  startTrace,
  addTraceStep,
  buildTraceStep
} = require('../services/traceService');
const {
  startWorkflow,
  updateStep,
  completeWorkflow
} = require('../services/progressTracker');

console.log('✅ chatRoute.js called');

async function handleChatRequest({ client, groq, body, res }) {
  const { message, sessionId, userId = 'default-user' } = body;

  if (!sessionId) throw new Error('Missing sessionId');
  if (!message?.trim()) throw new Error('Missing message');

  const classificationStartTime = Date.now();
  const traceId = startTrace(sessionId, message);
  startWorkflow(sessionId, { traceId, initialAgent: 'Orchestrator Agent' });

  const emitEvent = (stage, status, startTime, extraData = {}) => {
    if (!res) return;
    const endTime = status === 'completed' ? Date.now() : undefined;
    const duration = status === 'completed' ? (endTime - startTime) : undefined;
    const eventPayload = { stage, status, startTime, endTime, duration, ...extraData };

    res.write(`data: ${JSON.stringify(eventPayload)}\n\n`);
    if (status === 'completed') {
      addTraceStep(sessionId, buildTraceStep(stage, extraData, duration));
    }
    updateStep(sessionId, stage, status, {
      ...extraData,
      agent: stage === 'Query Rewrite' ? 'Memory Agent' : stage === 'Intent Classification' || stage === 'Decision Engine' ? 'Orchestrator Agent' : stage === 'LLM Generation' ? 'Response Agent' : undefined,
      traceId
    });
  };

  console.log(`\n========== LANGGRAPH RAG PIPELINE ==========`);
  console.log(`Session: ${sessionId} | User: ${userId.slice(0, 8)}...`);
  console.log(`Query: "${message}"`);

  try {
    const result = await runRagWorkflow({
      client,
      groq,
      body,
      res,
      emitEvent,
      traceId,
      classificationStartTime
    });

    if (result.earlyExit === 'WEB_RETRIEVAL') {
      const { intent, classification } = result;
      res.write(`data: ${JSON.stringify({
        type: 'result',
        data: {
          answer: 'Website retrieval route detected. The ingestion pipeline is configured but retrieval is not yet enabled.',
          evaluation: null,
          sources: ['Web'],
          confidence: 'High',
          pipeline: { intent, status: 'SKIPPED_URL', langGraph: true }
        }
      })}\n\n`);
      res.write('data: [DONE]\n\n');
      res.end();
      completeWorkflow(sessionId, 'completed');
      return;
    }

    if (result.earlyExit === 'NO_DOCS') {
      res.write(`data: ${JSON.stringify({
        type: 'result',
        data: {
          answer: 'No documents have been uploaded for this session.',
          evaluation: null,
          sources: [],
          confidence: 'Low',
          pipeline: { intent: result.intent, status: 'NO_DOCS', langGraph: true }
        }
      })}\n\n`);
      res.write('data: [DONE]\n\n');
      res.end();
      completeWorkflow(sessionId, 'completed');
      return;
    }

    res.write(`data: ${JSON.stringify({
      type: 'result',
      data: {
        answer: result.answer,
        evaluation: result.evaluation,
        verifiedConfidence: result.verifiedConfidence,
        sources: result.sources,
        confidence: result.confidence,
        confidenceScore: result.confidenceScore,
        confidenceBreakdown: result.confidenceBreakdown,
        sourceAttribution: result.sourceAttribution,
        sourceSummary: result.sourceSummary,
        traceId: result.traceId,
        pipeline: result.pipeline,
        selectedWorkflow: result.selectedWorkflow,
        agentExecutions: result.agentExecutions,
        workflowMetadata: result.workflowMetadata
      }
    })}\n\n`);
    res.write('data: [DONE]\n\n');
    res.end();
    completeWorkflow(sessionId, 'completed');

    console.log(`========== DONE (LangGraph) \n`);
  } catch (err) {
    console.error('🔥 LANGGRAPH PIPELINE ERROR:', err);
    completeWorkflow(sessionId, 'failed');
    if (!res.headersSent) {
      res.status(500).json({ error: err.message || 'Pipeline failure' });
    } else {
      res.write(`data: ${JSON.stringify({ error: err.message || 'Pipeline failure' })}\n\n`);
      res.end();
    }
  }
}

module.exports = { handleChatRequest };
