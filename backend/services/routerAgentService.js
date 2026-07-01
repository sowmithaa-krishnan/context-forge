/**
 * ROUTER AGENT SERVICE (Phase 4)
 *
 * Rule-based workflow classification with optional LLM fallback.
 * Determines the next deterministic node using fine-grained intents requested.
 */
const { ROUTER_AGENT_SYSTEM_PROMPT } = require('../prompts/routerAgentPrompt');

// Intents as requested: document_qa, coding, memory, greeting, calculation, tool_call,
// general_knowledge, follow_up, conversation, summarize, compare.
const WORKFLOW_PRIORITY = [
  'document_qa', 'tool_call', 'coding', 'calculation', 'memory',
  'summarize', 'compare', 'follow_up', 'greeting', 'conversation', 'general_knowledge'
];

const VALID_WORKFLOWS = new Set(WORKFLOW_PRIORITY);

const CODING_RE = /\b(write|create|implement|debug|fix|explain\s+code|programming|algorithm|docker|k8s|git|python|javascript|typescript|java|c\+\+|c#|sql|html|css|react|node|express)\b/i;
const DOCUMENT_RE = /\b(uploaded|attached\s+file|this\s+document|the\s+pdf|from\s+the\s+document|find\s+information\s+in\s+the\s+attached|in\s+my\s+resume|in\s+this\s+paper)\b/i;
const MEMORY_RE = /\b(what\s+did\s+i\s+(say|tell|ask)|remember\s+my|my\s+preferences|previous\s+conversation|last\s+time|earlier\s+chat|do\s+you\s+remember|past\s+conversation)\b/i;
const TOOL_CALL_RE = /\b(search\s+the\s+web|latest\s+news|weather|weather\s+in|stock\s+price|live\s+score|right\s+now|web\s+search|internet|time\s+is\s+it|current\s+date|today'?s?\s+date)\b/i;
const CALCULATION_RE = /\b(solve\s+|integrate|derivative|differentiate|calculate|compound\s+interest|equation|find\s+the\s+value\s+of|\d+\s*[+\-*/^]\s*\d+)\b/i;
const GREETING_RE = /^(hello|hi|hey|thanks|thank you|bye|goodbye|good morning|good evening)$/i;
const SUMMARIZE_RE = /\b(summarize|tldr|too\s+long\s+didn'?t\s+read|shorten|brief\s+summary|give\s+me\s+a\s+summary)\b/i;
const COMPARE_RE = /\b(compare\s+|contrast\s+|vs|versus|difference\s+between|pros\s+and\s+cons|advantage|disadvantage)\b/i;
const FOLLOW_UP_RE = /^(and\s+then|what\s+about|tell\s+me\s+more|why\?|how\s+so\?|expand\s+on\s+that|continue|go\s+on)$/i;
const CONVERSATION_RE = /\b(how\s+are\s+you|who\s+are\s+you|what\s+can\s+you\s+do|tell\s+me\s+a\s+joke)\b/i;

function detectApplicableWorkflows(message = '', context = {}) {
  const text = (message || '').trim();
  const applicable = new Set();
  if (!text) {
    applicable.add('general_knowledge');
    return applicable;
  }

  if (DOCUMENT_RE.test(text) || (context.hasDocuments && /\b(what\s+does|explain\s+this)\b/i.test(text))) applicable.add('document_qa');
  if (TOOL_CALL_RE.test(text)) applicable.add('tool_call');
  if (CODING_RE.test(text)) applicable.add('coding');
  if (CALCULATION_RE.test(text)) applicable.add('calculation');
  if (MEMORY_RE.test(text)) applicable.add('memory');
  if (SUMMARIZE_RE.test(text)) applicable.add('summarize');
  if (COMPARE_RE.test(text)) applicable.add('compare');
  if (FOLLOW_UP_RE.test(text)) applicable.add('follow_up');
  if (GREETING_RE.test(text)) applicable.add('greeting');
  if (CONVERSATION_RE.test(text)) applicable.add('conversation');

  if (applicable.size === 0) applicable.add('general_knowledge');
  return applicable;
}

function resolveByPriority(applicable) {
  for (const workflow of WORKFLOW_PRIORITY) {
    if (applicable.has(workflow)) return workflow;
  }
  return 'general_knowledge';
}

function classifyWorkflowRules(message, context = {}) {
  const applicable = detectApplicableWorkflows(message, context);
  const workflow = resolveByPriority(applicable);
  return {
    workflow,
    confidence: workflow === 'coding' || workflow === 'calculation' || workflow === 'tool_call' ? 0.98 : 0.85,
    reason: `Intent matched explicitly to ${workflow}`,
    method: 'rule',
    applicable: Array.from(applicable)
  };
}

async function classifyWorkflowLLM(groq, message, context = {}) {
  if (!groq) return null;
  const userBlock = context.hasDocuments
    ? `Context: User uploaded documents. Query: "${message}"`
    : `Query: "${message}"`;

  try {
    const completion = await groq.chat.completions.create({
      model: 'llama-3.1-8b-instant',
      messages: [
        { role: 'system', content: `Classify the user intent into exactly one of: ${WORKFLOW_PRIORITY.join(', ')}. Respond with JSON { "workflow": "...", "confidence": 0.9, "reason": "..." }` },
        { role: 'user', content: userBlock }
      ],
      response_format: { type: 'json_object' },
      temperature: 0
    });
    const parsed = JSON.parse(completion.choices[0].message.content);
    return {
      workflow: VALID_WORKFLOWS.has(parsed.workflow) ? parsed.workflow : 'general_knowledge',
      confidence: parsed.confidence || 0.80,
      reason: parsed.reason || 'LLM classification',
      method: 'llm'
    };
  } catch (err) {
    return null;
  }
}

async function classifyWorkflow(groq, message, context = {}) {
  const ruleResult = classifyWorkflowRules(message, context);
  if (ruleResult.applicable.length === 1 && ruleResult.confidence >= 0.85) {
    return ruleResult;
  }
  const llmResult = await classifyWorkflowLLM(groq, message, context);
  if (llmResult) {
    const merged = detectApplicableWorkflows(message, context);
    if (merged.has(llmResult.workflow)) {
      return { ...llmResult, applicable: Array.from(merged) };
    }
  }
  return ruleResult;
}

module.exports = { classifyWorkflow, WORKFLOW_PRIORITY };
