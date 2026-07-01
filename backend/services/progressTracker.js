const WORKFLOW_PROGRESS = new Map();

const STAGE_AGENT_MAP = {
  'Intent Classification': 'Orchestrator Agent',
  'Decision Engine': 'Orchestrator Agent',
  'Query Rewrite': 'Memory Agent',
  'Memory Retrieval': 'Retrieval Agent',
  'Parallel Retrieval': 'Retrieval Agent',
  'Hybrid Retrieval': 'Retrieval Agent',
  'Reranking': 'Retrieval Agent',
  'Compression': 'Retrieval Agent',
  'Token Budgeting': 'Response Agent',
  'Prompt Building': 'Response Agent',
  'LLM Generation': 'Response Agent',
  'Answer Verification': 'Evaluation Agent',
  'Memory Update': 'Memory Agent',
  'Evaluation': 'Evaluation Agent'
};

function createDefaultProgress(sessionId, traceId = null) {
  return {
    sessionId,
    traceId,
    currentStep: '',
    currentAgent: 'LangGraph Workflow',
    completedSteps: [],
    remainingSteps: [],
    durationMs: 0,
    status: 'idle',
    startedAt: null,
    lastUpdatedAt: null,
    stepMetadata: {}
  };
}

function startWorkflow(sessionId, { traceId = null, initialAgent = null } = {}) {
  const progress = createDefaultProgress(sessionId, traceId);
  progress.currentAgent = initialAgent || 'LangGraph Workflow';
  progress.status = 'running';
  progress.startedAt = Date.now();
  progress.lastUpdatedAt = Date.now();
  WORKFLOW_PROGRESS.set(sessionId, progress);
  return progress;
}

function updateStep(sessionId, stage, status = 'running', extra = {}) {
  if (!sessionId || !stage) return null;
  const progress = WORKFLOW_PROGRESS.get(sessionId) || startWorkflow(sessionId, { traceId: extra.traceId });
  const agent = extra.agent || STAGE_AGENT_MAP[stage] || progress.currentAgent || 'LangGraph Workflow';
  if (!progress.currentStep && progress.status === 'idle') {
    progress.status = 'running';
  }

  progress.currentStep = stage;
  progress.currentAgent = agent;
  progress.lastUpdatedAt = Date.now();
  progress.stepMetadata[stage] = { status, ...extra };

  if (!progress.remainingSteps.includes(stage) && !progress.completedSteps.includes(stage)) {
    progress.remainingSteps.push(stage);
  }

  if (status === 'completed') {
    if (!progress.completedSteps.includes(stage)) {
      progress.completedSteps.push(stage);
    }
    progress.remainingSteps = progress.remainingSteps.filter((item) => item !== stage);
    if (progress.remainingSteps.length === 0) {
      progress.currentStep = stage;
    }
  }

  if (status === 'failed') {
    progress.status = 'failed';
  }

  if (status === 'completed' && progress.completedSteps.length > 0 && progress.status !== 'failed') {
    progress.status = 'running';
  }

  if (progress.startedAt) {
    progress.durationMs = Date.now() - progress.startedAt;
  }

  return progress;
}

function completeWorkflow(sessionId, finalStatus = 'completed') {
  const progress = WORKFLOW_PROGRESS.get(sessionId);
  if (!progress) return null;
  progress.status = finalStatus;
  progress.lastUpdatedAt = Date.now();
  if (progress.startedAt) {
    progress.durationMs = Date.now() - progress.startedAt;
  }
  return progress;
}

function getWorkflow(sessionId) {
  if (!sessionId) {
    return createDefaultProgress(null);
  }
  if (!WORKFLOW_PROGRESS.has(sessionId)) return createDefaultProgress(sessionId);
  return WORKFLOW_PROGRESS.get(sessionId);
}

module.exports = {
  startWorkflow,
  updateStep,
  completeWorkflow,
  getWorkflow
};
