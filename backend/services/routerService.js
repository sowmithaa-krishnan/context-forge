/**
 * ROUTER SERVICE — INTENT CLASSIFIER
 *
 * Two-layer classification:
 *  1. LLM-based intent classification (primary)
 *  2. Keyword-based global memory trigger (safety net)
 *
 * Memory-related queries NEVER skip retrieval — even greeting-like phrasing
 * with memory triggers is forced to MEMORY_QUESTION + globalMemory mode.
 */
console.log("✅ routerService.js called");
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
  if (detectUrl(message)) {
    console.log(`🎯 INTENT OVERRIDE: URL Detected → "WEB_RETRIEVAL"`);
    return {
      intent: 'WEB_RETRIEVAL',
      confidence: 1.0,
      reasoning: 'URL detected in user message.',
      globalMemory: false,
      forceMemoryRetrieval: false
    };
  }

  const recentHistory = history.slice(-3).map(m => `${m.role}: ${m.content}`).join('\n');
  const hasMemoryKeywords = detectGlobalMemoryIntent(message);

  const systemPrompt = `You are an intent classifier for a RAG-based AI assistant.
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
  "reasoning": "brief explanation"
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

    if (hasMemoryKeywords && result.intent !== 'MEMORY_QUESTION') {
      console.log(`🔄 INTENT OVERRIDE: "${result.intent}" → "MEMORY_QUESTION" (keyword trigger detected)`);
      result = {
        intent: 'MEMORY_QUESTION',
        confidence: 0.95,
        reasoning: 'Keyword override: cross-session memory trigger detected',
        globalMemory: true,
        forceMemoryRetrieval: true
      };
    } else {
      result.globalMemory = result.intent === 'MEMORY_QUESTION' || hasMemoryKeywords;
      result.forceMemoryRetrieval = requiresMemoryRetrieval(
        result.intent,
        message,
        result.globalMemory
      );
    }

    console.log(`🎯 INTENT CLASSIFIED: ${result.intent} (${Math.round(result.confidence * 100)}%) | GlobalMemory: ${result.globalMemory} | ForceRetrieval: ${result.forceMemoryRetrieval}`);
    return result;
  } catch (err) {
    console.error('❌ CLASSIFICATION ERROR:', err);
    const memoryIntent = hasMemoryKeywords;
    return {
      intent: memoryIntent ? 'MEMORY_QUESTION' : 'DOCUMENT_QUESTION',
      confidence: 1.0,
      reasoning: 'Fallback due to error',
      globalMemory: memoryIntent,
      forceMemoryRetrieval: memoryIntent
    };
  }
}

module.exports = { classifyIntent, detectGlobalMemoryIntent, requiresMemoryRetrieval };
