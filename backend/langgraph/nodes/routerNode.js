/**
 * NODE: Router Agent (intent classifier for multi-agent workflow)
 */
const { RouterAgent } = require('../../agents/RouterAgent');

const routerAgent = new RouterAgent();

async function routerAgentNode(state) {
  return routerAgent.execute(state);
}

/** @deprecated use routerAgentNode — kept for tests importing routerNode */
async function routerNode(state) {
  const result = await routerAgent.execute(state);
  const { tracking, agentExecutions, errors, activeAgent, ...updates } = result;
  return updates;
}

function routeDecision(state) {
  const workflow = state.selectedWorkflow || state.workflowMetadata?.routerWorkflow;
  if (workflow) return workflow;

  const { intent } = state;
  if (intent === 'MEMORY' || intent === 'MEMORY_QUESTION') return 'memory';
  if (intent === 'DOCUMENT' || intent === 'DOCUMENT_QUESTION') return 'document';
  if (intent === 'SEARCH') return 'search';
  if (intent === 'PROGRAMMING') return 'programming';
  if (intent === 'REASONING') return 'reasoning';
  if (intent === 'MATH') return 'math';
  return 'general';
}

function normalizeWorkflowName(value) {
  if (!value) return 'general';
  const v = String(value).toLowerCase().trim();
  if (VALID.has(v)) return v;
  if (v.includes('document')) return 'document';
  if (v.includes('memory')) return 'memory';
  if (v.includes('program')) return 'programming';
  if (v.includes('search')) return 'search';
  if (v.includes('reason')) return 'reasoning';
  if (v.includes('math')) return 'math';
  return 'general';
}

const VALID = new Set(['general', 'programming', 'document', 'search', 'memory', 'reasoning', 'math']);

module.exports = { routerAgentNode, routerNode, routeDecision, normalizeWorkflowName };
