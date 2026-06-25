/**
 * DECISION ENGINE SERVICE
 *
 * Formally handles:
 * 1. URL detection (forces WEB_RETRIEVAL route)
 * 2. LLM-based intent classification
 * 3. Mapping intent to selectedRoute
 * 4. Generating reasoning/reasons for routing decisions
 */

console.log("✅ decisionEngine.js called");

const GLOBAL_MEMORY_TRIGGERS = [
  'previous', 'last time', 'earlier chat', 'before',
  'what did i say', 'remember', 'recall', 'past conversation',
  'last session', 'other chat', 'earlier session', 'previously',
  'you told me', 'i told you', 'we discussed', 'we talked about',
  'do you remember', 'from before', 'in the past',
  'previous conversation', 'earlier message', 'what i said'
];

function detectGlobalMemoryIntent(message) {
  const lower = message.toLowerCase();
  return GLOBAL_MEMORY_TRIGGERS.some(trigger => lower.includes(trigger));
}

function detectUrl(message) {
  const urlRegex = /(https?:\/\/[^\s]+)/g;
  return urlRegex.test(message);
}

function requiresMemoryRetrieval(intent, message, globalMemory = false) {
  if (intent === 'GREETING' || intent === 'WEB_RETRIEVAL' || intent === 'DOCUMENT_QUESTION') return false;
  return (
    globalMemory ||
    intent === 'MEMORY_QUESTION' ||
    intent === 'MIXED' ||
    detectGlobalMemoryIntent(message)
  );
}

async function classifyIntent(groq, message, history = []) {
  const isUrl = detectUrl(message);
  if (isUrl) {
    console.log(`🎯 INTENT OVERRIDE: URL Detected → "WEB_RETRIEVAL"`);
    return {
      intent: 'WEB_RETRIEVAL',
      selectedRoute: 'WEB_RETRIEVAL',
      confidence: 1.0,
      reason: 'URL detected in user message. Routing to website retrieval preparation.',
      reasoning: 'URL detected in user message. Routing to website retrieval preparation.',
      globalMemory: false,
      forceMemoryRetrieval: false
    };
  }

  const recentHistory = history.slice(-3).map(m => `${m.role}: ${m.content}`).join('\n');
  const hasMemoryKeywords = detectGlobalMemoryIntent(message);

  const systemPrompt = `You are an intent classifier and router for a RAG-based AI assistant.
Categorize the user's latest query into exactly ONE of these intents:

1. "GREETING": Simple hellos, goodbyes, or pleasantries with no question attached (e.g. "hi", "hello").
2. "SMALL_TALK": General chat or questions that do NOT reference past interactions, personal info, or documents (e.g. "how are you", "what is 2+2").
3. "DOCUMENT_QUESTION": Questions that require searching through uploaded documents or technical context.
4. "MEMORY_QUESTION": Questions about past conversations, the user's name, preferences, past messages, or anything the user said previously — even in other chat sessions. Includes phrases like "what did I say", "last time", "previous chat", "do you remember".
5. "MIXED": A combination of document-related and memory-related questions, or general questions that also ask for context from documents and memory.

CRITICAL RULES:
- If the user references ANY past conversation, previous session, or earlier message → "MEMORY_QUESTION" or "MIXED".
- Greeting + memory reference (e.g. "Hi, what did I say last time?") → "MEMORY_QUESTION".
- "What did I say?" / "previous conversation" / "last time" → ALWAYS "MEMORY_QUESTION" or "MIXED".

Return ONLY a JSON object:
{
  "intent": "GREETING" | "SMALL_TALK" | "DOCUMENT_QUESTION" | "MEMORY_QUESTION" | "MIXED",
  "confidence": 0.0 to 1.0,
  "reason": "brief explanation of why this intent is chosen and why it maps to the routing strategy"
}

User Message: "${message}"
Recent Context:
${recentHistory}`;

  try {
    const completion = await groq.chat.completions.create({
      model: 'llama-3.3-70b-versatile',
      messages: [{ role: 'system', content: systemPrompt }],
      response_format: { type: 'json_object' },
      temperature: 0
    });

    let result = JSON.parse(completion.choices[0].message.content);

    // Apply keyword overrides
    if (hasMemoryKeywords && result.intent !== 'MEMORY_QUESTION' && result.intent !== 'MIXED') {
      console.log(`🔄 INTENT OVERRIDE: "${result.intent}" → "MEMORY_QUESTION" (keyword trigger detected)`);
      result.intent = 'MEMORY_QUESTION';
      result.confidence = 0.95;
      result.reason = 'Keyword override: cross-session memory trigger detected (' + (result.reason || '') + ')';
    }

    // Determine route mapping
    let selectedRoute = 'DIRECT_LLM';
    if (result.intent === 'GREETING') selectedRoute = 'DIRECT_LLM';
    else if (result.intent === 'SMALL_TALK') selectedRoute = 'DIRECT_LLM';
    else if (result.intent === 'MEMORY_QUESTION') selectedRoute = 'MEMORY_RETRIEVAL';
    else if (result.intent === 'DOCUMENT_QUESTION') selectedRoute = 'DOCUMENT_RETRIEVAL';
    else if (result.intent === 'MIXED') selectedRoute = 'MIXED_RETRIEVAL';

    const globalMemory = result.intent === 'MEMORY_QUESTION' || hasMemoryKeywords;
    const forceMemoryRetrieval = requiresMemoryRetrieval(
      result.intent,
      message,
      globalMemory
    );

    const finalResult = {
      intent: result.intent,
      selectedRoute,
      confidence: result.confidence,
      reason: result.reason || 'Intent classified and routed successfully.',
      reasoning: result.reason || 'Intent classified and routed successfully.', // for backward compatibility
      globalMemory,
      forceMemoryRetrieval
    };

    console.log(`🎯 DECISION ENGINE: Intent: ${finalResult.intent} | Route: ${finalResult.selectedRoute} (${Math.round(finalResult.confidence * 100)}%)`);
    return finalResult;
  } catch (err) {
    console.error('❌ DECISION ENGINE CLASSIFICATION ERROR:', err);
    const memoryIntent = hasMemoryKeywords;
    const fallbackIntent = memoryIntent ? 'MEMORY_QUESTION' : 'DOCUMENT_QUESTION';
    const fallbackRoute = memoryIntent ? 'MEMORY_RETRIEVAL' : 'DOCUMENT_RETRIEVAL';
    return {
      intent: fallbackIntent,
      selectedRoute: fallbackRoute,
      confidence: 1.0,
      reason: 'Fallback due to classification error: ' + err.message,
      reasoning: 'Fallback due to classification error: ' + err.message,
      globalMemory: memoryIntent,
      forceMemoryRetrieval: memoryIntent
    };
  }
}

const { getRetrievalConfig } = require('../config/retrievalConfig');

/** Rule-based retrieval strategy selection */
function resolveRetrievalPlan(classification, query, options = {}) {
  const cfg = getRetrievalConfig();
  const { intent, confidence, forceMemoryRetrieval } = classification;

  const hasExactId = /\b(v?\d+\.\d+(?:\.\d+)?|[A-Z]{2,}-\d+|#[\w-]+)\b/.test(query);
  const hasQuotedTerm = /"[^"]+"|'[^']+'/.test(query);
  const isKeywordHeavy = hasExactId || hasQuotedTerm;
  const isConceptual = /\b(explain|how does|why|what is|describe|compare|overview)\b/i.test(query);

  let retrievalMode = 'hybrid';
  let fusionStrategy = cfg.fusionStrategy;
  let weights = { vector: cfg.vectorWeight, bm25: cfg.bm25Weight };
  let reason = 'Default hybrid retrieval balances semantic and keyword signals.';
  let planConfidence = confidence ?? 0.8;

  if (isKeywordHeavy) {
    retrievalMode = 'bm25';
    weights = { vector: 0.2, bm25: 0.8 };
    reason = 'Exact ID, version, or quoted term detected → BM25-primary retrieval.';
    planConfidence = Math.max(planConfidence, 0.85);
  } else if (isConceptual) {
    retrievalMode = 'vector';
    weights = { vector: 0.9, bm25: 0.1 };
    reason = 'Conceptual question detected → vector-primary retrieval.';
    planConfidence = Math.max(planConfidence, 0.85);
  }

  const enableMemoryRetrieval = forceMemoryRetrieval ||
    intent === 'MEMORY_QUESTION' || intent === 'MIXED';
  const enableDocumentRetrieval = intent === 'DOCUMENT_QUESTION' || intent === 'MIXED';
  const enableCompression = intent !== 'GREETING' && intent !== 'SMALL_TALK';

  if (intent === 'GREETING' || intent === 'SMALL_TALK') {
    return {
      retrievalMode: 'none',
      fusionStrategy,
      weights,
      retrievalTopK: 0,
      rerankTopK: cfg.rerankTopK,
      enableCompression: false,
      enableMemoryRetrieval: false,
      enableDocumentRetrieval: false,
      confidence: planConfidence,
      reason: 'Greeting/small-talk — retrieval skipped.',
      decisionMethod: 'rule'
    };
  }

  console.log(`🧭 RETRIEVAL PLAN: mode=${retrievalMode} | mem=${enableMemoryRetrieval} | docs=${enableDocumentRetrieval} | compress=${enableCompression}`);

  return {
    retrievalMode,
    fusionStrategy,
    weights,
    retrievalTopK: cfg.retrievalTopK,
    rerankTopK: cfg.rerankTopK,
    enableCompression,
    enableMemoryRetrieval,
    enableDocumentRetrieval,
    confidence: planConfidence,
    reason,
    decisionMethod: 'rule',
    ...options
  };
}

/** Optional LLM augmentation for ambiguous queries */
async function resolveRetrievalPlanWithLLM(groq, classification, query) {
  const rulePlan = resolveRetrievalPlan(classification, query);

  if (classification.confidence >= 0.85) return rulePlan;

  try {
    const prompt = `Given query: "${query}" and intent: ${classification.intent}, choose retrieval strategy.
Return JSON: { "retrievalMode": "vector"|"bm25"|"hybrid", "enableCompression": boolean, "reason": string }`;

    const completion = await groq.chat.completions.create({
      model: 'llama-3.3-70b-versatile',
      messages: [{ role: 'system', content: prompt }],
      response_format: { type: 'json_object' },
      temperature: 0
    });

    const llm = JSON.parse(completion.choices[0].message.content);
    return {
      ...rulePlan,
      retrievalMode: llm.retrievalMode || rulePlan.retrievalMode,
      enableCompression: llm.enableCompression ?? rulePlan.enableCompression,
      reason: `[LLM] ${llm.reason || rulePlan.reason}`,
      decisionMethod: 'rule+llm',
      confidence: Math.min(1, (rulePlan.confidence + 0.1))
    };
  } catch {
    return rulePlan;
  }
}

module.exports = {
  classifyIntent,
  detectGlobalMemoryIntent,
  requiresMemoryRetrieval,
  detectUrl,
  resolveRetrievalPlan,
  resolveRetrievalPlanWithLLM
};
