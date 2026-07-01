/**
 * TRACE SERVICE (Phase 8 — MongoDB)
 *
 * Captures the full reasoning path of a RAG pipeline request per session.
 * Stores traces in MongoDB (AgentExecution) for persistent latency tracking.
 */

const { v4: uuidv4 } = require('uuid');
const AgentExecution = require('../models/AgentExecution');

// In-memory cache (LRU-style) for the duration of a request
const TRACES = new Map();
const MAX_TRACES = 100;

function startTrace(sessionId, query) {
  const traceId = uuidv4();

  if (TRACES.size >= MAX_TRACES) {
    const firstKey = TRACES.keys().next().value;
    TRACES.delete(firstKey);
  }

  TRACES.set(sessionId, {
    sessionId,
    traceId,
    query,
    startedAt: new Date().toISOString(),
    completedAt: null,
    durationMs: null,
    steps: [],
    summary: { query }
  });

  return traceId;
}

function addTraceStep(sessionId, step) {
  const trace = TRACES.get(sessionId);
  if (!trace) return;
  trace.steps.push({
    stage: step.stage,
    status: step.status || 'completed',
    data: step.data || {},
    timestamp: new Date().toISOString(),
    durationMs: step.durationMs || null
  });
}

function updateTraceSummary(sessionId, summaryData) {
  const trace = TRACES.get(sessionId);
  if (!trace) return;
  Object.assign(trace.summary, summaryData);
}

async function finalizeTrace(sessionId, finalSummary = {}, _client = null) {
  const trace = TRACES.get(sessionId);
  if (!trace) return;

  trace.completedAt = new Date().toISOString();
  trace.durationMs = trace.startedAt
    ? new Date(trace.completedAt) - new Date(trace.startedAt)
    : null;

  Object.assign(trace.summary, finalSummary);

  // Persist to MongoDB
  persistTrace(trace).catch(err => console.error('⚠️ Trace persistence failed:', err));
}

async function persistTrace(trace) {
  try {
    const nodesExecuted = (trace.steps || []).map(s => ({
      nodeName: s.stage,
      status: s.status,
      latency: s.durationMs,
      details: s.data
    }));

    await AgentExecution.create({
      executionId: trace.traceId,
      sessionId: trace.sessionId,
      intent: trace.summary?.intent || '',
      totalResponseTime: trace.durationMs,
      nodesExecuted
    });
  } catch (err) {
    // Don't crash the pipeline on trace failure
    console.warn('⚠️ Could not persist trace to MongoDB:', err.message);
  }
}

async function getTrace(sessionId, _client = null) {
  // 1. In-memory cache hit
  if (TRACES.has(sessionId)) return TRACES.get(sessionId);

  // 2. Load from MongoDB
  try {
    const record = await AgentExecution.findOne({ sessionId }).sort({ createdAt: -1 });
    if (record) {
      const rebuilt = {
        sessionId: record.sessionId,
        traceId: record.executionId,
        query: '',
        startedAt: record.createdAt,
        completedAt: null,
        durationMs: record.totalResponseTime,
        steps: (record.nodesExecuted || []).map(n => ({
          stage: n.nodeName,
          status: n.status,
          durationMs: n.latency,
          data: n.details || {}
        })),
        summary: { intent: record.intent }
      };
      TRACES.set(sessionId, rebuilt);
      return rebuilt;
    }
  } catch (err) {
    console.error('⚠️ Failed to load trace from MongoDB:', err.message);
  }

  return null;
}

module.exports = {
  startTrace,
  addTraceStep,
  updateTraceSummary,
  finalizeTrace,
  getTrace,
  buildTraceStep: (stage, data, durationMs = null) => ({ stage, status: 'completed', data, durationMs })
};
