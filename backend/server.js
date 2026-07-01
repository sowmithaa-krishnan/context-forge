const express = require('express');
const cors = require('cors');
const weaviate = require('weaviate-client');
const Groq = require('groq-sdk');
const connectDB = require('./config/db');
const { initCollections } = require('./config/weaviateInit');
const { createUploadRouter } = require('./routes/uploadRoute');
const { handleChatRequest } = require('./routes/chatRoute');
const { getRecentMessages } = require('./history/historyManager');
const { retrieveMemories } = require('./memory/memoryRetriever');
const { createSession, getSessions, deleteSession } = require('./services/sessionService');
const { runBenchmark } = require('./services/benchmarkService');
const COLLECTIONS = require('./config/collections');

// Phase 1-10: New services and routes
const { createEvaluatorRouter } = require('./routes/evaluatorRoute');
const { getTrace } = require('./services/traceService');
const { getSourcesForSession } = require('./services/sourceAttributionService');

require('dotenv').config({ override: true });

const app = express();
const port = process.env.PORT || 3001;

app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));

const server = app.listen(port, () => {
  console.log(`🚀 Server running on port ${port}`);
});
server.timeout = 600000;

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });
let client;
let uploadRouter = null;
let evaluatorRouter = null;
const serverStartTime = Date.now();

function formatUptime(ms) {
  const s = Math.floor(ms / 1000);
  const m = Math.floor(s / 60);
  const h = Math.floor(m / 60);
  if (h > 0) return `${h}h ${m % 60}m`;
  if (m > 0) return `${m}m ${s % 60}s`;
  return `${s}s`;
}

async function initWeaviate() {
  try {
    client = await weaviate.connectToLocal();
    console.log('✅ Connected to Weaviate');
    await initCollections(client);
    const monitoring = require('./services/monitoringService');
    const sync = monitoring.syncFromWeaviate;
    if (typeof sync === 'function') {
      await sync(client);
    } else {
      console.warn('⚠️ syncFromWeaviate is not a function. It is:', typeof sync);
    }
    uploadRouter = createUploadRouter(client);
    evaluatorRouter = createEvaluatorRouter(client);
  } catch (err) {
    console.error('❌ Weaviate Init Error:', err);
  }
}

connectDB();
initWeaviate();

app.use('/api/upload', (req, res, next) => {
  if (!uploadRouter) return res.status(503).json({ error: 'Weaviate not ready' });
  return uploadRouter(req, res, next);
});

// Advanced Chat Management API
const chatCrudRouter = require('./routes/chatCrudRoute');
app.use('/api/chat-crud', chatCrudRouter);

// Conversational RAG Streaming Endpoint (Original /api/chat)
app.post('/api/chat', async (req, res) => {
  try {
    if (!client) return res.status(503).json({ error: 'Weaviate not ready' });
    
    // Set headers for Server-Sent Events (SSE) streaming
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    
    await handleChatRequest({ client, groq, body: req.body, res });
  } catch (err) {
    console.error('🔥 CHAT ERROR:', err);
    if (!res.headersSent) {
      res.status(500).json({ error: err.message || 'Pipeline failure' });
    } else {
      res.write(`data: ${JSON.stringify({ error: err.message || 'Pipeline failure' })}\n\n`);
      res.end();
    }
  }
});

// Sessions
app.post('/api/session', async (req, res) => {
  try {
    const { userId = 'default-user' } = req.body;
    const session = await createSession(client, 'New Chat', userId);
    res.json({ ...session, sessionId: session.id });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/sessions', async (req, res) => {
  try {
    const userId = req.query.userId || 'default-user';
    const { getSessions } = require('./services/sessionService');
    const sessions = await getSessions(client, userId);
    res.json(sessions);
  } catch (err) {
    console.error('❌ Sessions API Error:', err);
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/history/:sessionId', async (req, res) => {
  try {
    const history = await getRecentMessages(client, req.params.sessionId, 100);
    res.json(history);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/session/:sessionId', async (req, res) => {
  try {
    await deleteSession(client, req.params.sessionId);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// User long-term memories (debug / UI)
app.get('/api/memory', async (req, res) => {
  try {
    const userId = req.query.userId || 'default-user';
    const query = req.query.q || '';
    const memories = query
      ? await retrieveMemories(client, userId, query, 20)
      : await retrieveMemories(client, userId, 'user preferences goals projects', 20);
    res.json(memories);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/benchmark', async (req, res) => {
  try {
    const metrics = await runBenchmark(client);
    res.json(metrics);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/health', (req, res) => {
  try {
    const uptimeMs = Date.now() - serverStartTime;
    res.json({
      status: client ? 'ok' : 'error',
      weaviate: client ? 'connected' : 'disconnected',
      uptimeMs,
      uptimeHuman: formatUptime(uptimeMs),
      timestamp: new Date().toISOString()
    });
  } catch (err) {
    console.error('❌ Health Check Error:', err);
    res.status(500).json({ error: err.message });
  }
});

// ── Phase 1: Evaluation endpoints ──────────────────────────
app.use('/api/evaluate', (req, res, next) => {
  if (!client) return res.status(503).json({ error: 'Weaviate not ready' });
  return evaluatorRouter(req, res, next);
});

app.use('/api/evaluation', (req, res, next) => {
  if (!client) return res.status(503).json({ error: 'Weaviate not ready' });
  return evaluatorRouter(req, res, next);
});

// ── Phase 8: Monitoring endpoint ────────────────────────────
app.get('/api/metrics', (req, res) => {
  try {
    const { getAggregateMetrics, getRecentRequests } = require('./services/monitoringService');
    const n = parseInt(req.query.recent) || 20;
    const aggregate = getAggregateMetrics();
    const recent = getRecentRequests(n);
    res.json({ aggregate, recent });
  } catch (err) {
    console.error('❌ Metrics API Error:', err);
    res.status(500).json({ error: err.message });
  }
});

// ── Phase 4: Trace endpoint ─────────────────────────────────
app.get('/api/trace/:sessionId', (req, res) => {
  try {
    const { getTrace } = require('./services/traceService');
    const trace = getTrace(req.params.sessionId);
    if (!trace) {
      return res.status(404).json({ error: 'No trace found for this session. Send a chat message first.' });
    }
    res.json(trace);
  } catch (err) {
    console.error('❌ Trace API Error:', err);
    res.status(500).json({ error: err.message });
  }
});

// ── Phase 3: Sources endpoint ───────────────────────────────
app.get('/api/sources/:sessionId', (req, res) => {
  try {
    const { getSourcesForSession } = require('./services/sourceAttributionService');
    const attribution = getSourcesForSession(req.params.sessionId);
    if (!attribution) {
      return res.status(404).json({ error: 'No source attribution found for this session.' });
    }
    res.json(attribution);
  } catch (err) {
    console.error('❌ Sources API Error:', err);
    res.status(500).json({ error: err.message });
  }
});

// ── Phase 2: Confidence endpoint ────────────────────────────
// ── Phase 10: Multi-Agent Execution endpoint ────────
app.get('/api/agents/:sessionId', (req, res) => {
  try {
    const { getTrace } = require('./services/traceService');
    const trace = getTrace(req.params.sessionId);
    if (!trace) {
      return res.status(404).json({ error: 'No agent activity found for this session.' });
    }
    res.json({
      sessionId: req.params.sessionId,
      activeAgent: trace.summary?.activeAgent || 'None',
      agents: trace.summary?.agentExecutions || [],
      communications: trace.summary?.agentCommunications || [],
      timing: trace.summary?.timing || {}
    });
  } catch (err) {
    console.error('❌ Agents API Error:', err);
    res.status(500).json({ error: err.message });
  }
});

// ── Phase 10: Retrieval Flow endpoint ──────────────────
app.get('/api/retrieval-flow/:sessionId', (req, res) => {
  try {
    const { getTrace } = require('./services/traceService');
    const trace = getTrace(req.params.sessionId);
    if (!trace) {
      return res.status(404).json({ error: 'No retrieval flow data found.' });
    }
    res.json({
      sessionId: req.params.sessionId,
      query: trace.query,
      rewritten: trace.summary?.rewrittenQuery,
      intent: trace.summary?.intent,
      retrieval: trace.summary?.retrieval || {},
      analysis: trace.summary?.analysis || {},
      sources: trace.summary?.attribution || []
    });
  } catch (err) {
    console.error('❌ Retrieval-Flow API Error:', err);
    res.status(500).json({ error: err.message });
  }
});

// ── Phase 10: Workflow / LangGraph state endpoint ───────────
app.get('/api/workflow/:sessionId', (req, res) => {
  try {
    const { getWorkflow } = require('./services/progressTracker');
    const workflow = getWorkflow(req.params.sessionId);
    if (!workflow) {
      return res.status(404).json({ error: 'No workflow state found for this session.' });
    }

    res.json({
      currentStep: workflow.currentStep,
      currentAgent: workflow.currentAgent,
      completedSteps: workflow.completedSteps,
      remainingSteps: workflow.remainingSteps,
      durationMs: workflow.durationMs,
      status: workflow.status,
      traceId: workflow.traceId,
      startedAt: workflow.startedAt,
      lastUpdatedAt: workflow.lastUpdatedAt
    });
  } catch (err) {
    console.error('❌ Workflow API Error:', err);
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/debug', async (req, res) => {
  try {
    const docs = await client.collections.get(COLLECTIONS.DOCUMENTS).query.fetchObjects({ limit: 10 });
    res.json(docs);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/clear', async (req, res) => {
  try {
    await client.collections.delete(COLLECTIONS.DOCUMENTS);
    await client.collections.delete(COLLECTIONS.LEGACY_DOCUMENTS);
    await initWeaviate();
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── Global Error Handler ──
app.use((err, req, res, next) => {
  console.error('💥 UNCAUGHT ERROR:', err);
  if (!res.headersSent) {
    res.status(500).json({
      error: 'Internal Server Error',
      message: err.message,
      stack: process.env.NODE_ENV === 'development' ? err.stack : undefined
    });
  }
});
