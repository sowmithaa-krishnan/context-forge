/**
 * ROUTER AGENT SERVICE
 *
 * Rule-based workflow classification with optional Groq LLM fallback.
 * Returns: { workflow, confidence, reason, method }
 */
const { ROUTER_AGENT_SYSTEM_PROMPT } = require('../prompts/routerAgentPrompt');

const WORKFLOW_PRIORITY = ['document', 'memory', 'programming', 'search', 'reasoning', 'math', 'general'];

const VALID_WORKFLOWS = new Set(WORKFLOW_PRIORITY);

const PROGRAMMING_RE = new RegExp(
  '\\b(' +
  'write\\s+(a\\s+)?(python|java|javascript|typescript|c\\+\\+|c#|sql|html|css|react|node|code|program)|' +
  'create\\s+(a\\s+)?(python|java|javascript|class|function|api|rest|program)|' +
  'implement\\s+|debug\\s+|fix\\s+(this\\s+)?(error|bug|code|component)|' +
  'explain\\s+(this\\s+)?code|explain\\s+(java|python|javascript|inheritance)|' +
  'programming|algorithm|data\\s+structure|merge\\s+sort|bubble\\s+sort|binary\\s+search|' +
  'docker|kubernetes|k8s|git\\s+|linux\\s+command|langchain|langgraph|' +
  'spring\\s+boot|express\\.?js|node\\.?js|react\\s+component|rest\\s+api|' +
  'array\\s+program|reverse\\s+a\\s+string|machine\\s+learning\\s+implementation|' +
  'python|javascript|typescript|java\\b|c\\+\\+|c#|sql\\b|html|css|react|node\\.js|express' +
  ')\\b',
  'i'
);

const DOCUMENT_RE = /\b(uploaded|attached\s+file|my\s+pdf|my\s+resume|this\s+document|this\s+file|the\s+pdf|the\s+uploaded|from\s+the\s+document|in\s+the\s+attached|chapter\s+\d+\s+of\s+(this|the|my)|summarize\s+the\s+uploaded|find\s+information\s+in\s+the\s+attached)\b/i;

const MEMORY_RE = /\b(what\s+did\s+i\s+(say|tell|ask)|remember\s+my|my\s+preferences|previous\s+conversation|yesterday|last\s+time|earlier\s+chat|do\s+you\s+remember|past\s+conversation|what\s+are\s+my\s+preferences)\b/i;

const SEARCH_RE = /\b(latest\s+(news|ai|update)|current\s+weather|today'?s?\s+(weather|stock|price)|live\s+|ipl\s+score|stock\s+price|right\s+now|as\s+of\s+today)\b/i;

const REASONING_RE = /\b(compare\s+|contrast\s+|design\s+a\s+|which\s+(database|architecture|approach)|pros\s+and\s+cons|brainstorm|trade.?off|scalable\s+architecture|microservices\s+vs|monolith)\b/i;

const MATH_RE = /\b(solve\s+|integrate|derivative|differentiate|calculate\s+|compound\s+interest|equation|x\\^2|x²|find\s+the\s+value\s+of|\d+\s*[+\-*/^]\s*\d+)\b/i;

function detectApplicableWorkflows(message = '', context = {}) {
  const text = (message || '').trim();
  const applicable = new Set();

  if (!text) {
    applicable.add('general');
    return applicable;
  }

  const explicitDocument = DOCUMENT_RE.test(text);
  const docContext = context.hasDocuments === true;

  if (explicitDocument || (docContext && /\b(summarize|explain|find|what\s+does|chapter|section|page)\b/i.test(text) && /\b(document|pdf|file|resume|paper|report)\b/i.test(text))) {
    applicable.add('document');
  }

  if (MEMORY_RE.test(text)) applicable.add('memory');

  if (PROGRAMMING_RE.test(text)) applicable.add('programming');

  if (SEARCH_RE.test(text)) applicable.add('search');

  if (REASONING_RE.test(text)) applicable.add('reasoning');

  if (MATH_RE.test(text)) applicable.add('math');

  if (/\b(hello|hi|hey|thanks|thank you|bye|goodbye|good morning|good evening)\b/i.test(text) && applicable.size === 0) {
    applicable.add('general');
  }

  if (/\b(what is|who is|who invented|explain photosynthesis|tell me about)\b/i.test(text) && !applicable.has('programming')) {
    applicable.add('general');
  }

  if (applicable.size === 0) applicable.add('general');

  return applicable;
}

function resolveByPriority(applicable) {
  for (const workflow of WORKFLOW_PRIORITY) {
    if (applicable.has(workflow)) return workflow;
  }
  return 'general';
}

function classifyWorkflowRules(message, context = {}) {
  const applicable = detectApplicableWorkflows(message, context);
  const workflow = resolveByPriority(applicable);

  const reasons = {
    document: 'The answer requires an uploaded document.',
    memory: 'The user is referring to previous conversations.',
    programming: 'The user is requesting code or programming assistance.',
    search: 'Live internet information is required.',
    reasoning: 'The query requires logical reasoning or comparison.',
    math: 'The query is a mathematical calculation.',
    general: applicable.has('general') && applicable.size === 1
      ? 'Greeting or general knowledge question.'
      : 'Default general assistance path.'
  };

  return {
    workflow,
    confidence: workflow === 'programming' || workflow === 'document' ? 0.99 : 0.92,
    reason: reasons[workflow] || 'Workflow selected by priority rules.',
    method: 'rule',
    applicable: Array.from(applicable)
  };
}

async function classifyWorkflowLLM(groq, message, context = {}) {
  if (!groq) return null;

  const userBlock = context.hasDocuments
    ? `Context: User has uploaded documents in this session.\nUser query: "${message}"`
    : `Context: No uploaded documents required unless query explicitly references files.\nUser query: "${message}"`;

  try {
    const completion = await groq.chat.completions.create({
      model: 'llama-3.3-70b-versatile',
      messages: [
        { role: 'system', content: ROUTER_AGENT_SYSTEM_PROMPT },
        { role: 'user', content: userBlock }
      ],
      response_format: { type: 'json_object' },
      temperature: 0
    });

    const parsed = JSON.parse(completion.choices[0].message.content);
    const workflow = VALID_WORKFLOWS.has(parsed.workflow) ? parsed.workflow : 'general';

    return {
      workflow,
      confidence: typeof parsed.confidence === 'number' ? parsed.confidence : 0.85,
      reason: parsed.reason || 'LLM router classification.',
      method: 'llm'
    };
  } catch (err) {
    console.warn('⚠️ Router Agent LLM failed:', err.message);
    return null;
  }
}

/**
 * Main entry — rules first; LLM when confidence would be ambiguous or useLLM forced.
 */
async function classifyWorkflow(groq, message, context = {}) {
  const ruleResult = classifyWorkflowRules(message, context);

  const ambiguous = ruleResult.applicable.length > 1 &&
    !['document', 'memory', 'programming'].includes(ruleResult.workflow);

  if (!ambiguous && ruleResult.confidence >= 0.92) {
    return ruleResult;
  }

  const llmResult = await classifyWorkflowLLM(groq, message, context);
  if (llmResult) {
    const mergedApplicable = detectApplicableWorkflows(message, context);
    if (mergedApplicable.has(llmResult.workflow)) {
      return { ...llmResult, applicable: Array.from(mergedApplicable) };
    }
    const workflow = resolveByPriority(mergedApplicable);
    return {
      workflow,
      confidence: llmResult.confidence,
      reason: `${llmResult.reason} (priority-adjusted to ${workflow})`,
      method: 'llm+priority',
      applicable: Array.from(mergedApplicable)
    };
  }

  return ruleResult;
}

/** Backward-compatible alias used by routerNode */
function classifyAgentIntent(groq, message = '', context = {}) {
  const result = classifyWorkflowRules(message, context);
  const intentMap = {
    general: 'GENERAL',
    programming: 'PROGRAMMING',
    document: 'DOCUMENT',
    search: 'SEARCH',
    memory: 'MEMORY',
    reasoning: 'REASONING',
    math: 'MATH'
  };
  return {
    intent: intentMap[result.workflow] || 'GENERAL',
    confidence: result.confidence,
    reason: result.reason,
    selectedWorkflow: result.workflow,
    workflow: result.workflow
  };
}

module.exports = {
  classifyWorkflow,
  classifyWorkflowRules,
  classifyAgentIntent,
  detectApplicableWorkflows,
  resolveByPriority,
  WORKFLOW_PRIORITY
};
