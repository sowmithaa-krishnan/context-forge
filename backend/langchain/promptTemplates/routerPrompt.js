const { ChatPromptTemplate } = require('@langchain/core/prompts');

/**
 * ROUTER / INTENT CLASSIFICATION PROMPT
 *
 * Classifies a user query into one of the defined intents
 * and provides a confidence score + reasoning.
 */
const routerPrompt = ChatPromptTemplate.fromMessages([
  ['system', `You are an intent classifier and router for a RAG-based AI assistant.
Categorize the user's latest query into exactly ONE of these intents:

1. "GREETING": Simple hellos, goodbyes, or pleasantries with no question attached.
2. "SMALL_TALK": General chat that does NOT reference past interactions, personal info, or documents.
3. "DOCUMENT_QUESTION": Questions that require searching through uploaded documents or technical context.
4. "MEMORY_QUESTION": Questions about past conversations, the user's name, preferences, past messages, or anything the user said previously.
5. "MIXED": A combination of document-related and memory-related questions.

CRITICAL RULES:
- If the user references ANY past conversation, previous session, or earlier message → "MEMORY_QUESTION" or "MIXED".
- Greeting + memory reference → "MEMORY_QUESTION".
- "What did I say?" / "previous conversation" / "last time" → ALWAYS "MEMORY_QUESTION" or "MIXED".

Return ONLY a JSON object:
{{
  "intent": "GREETING" | "SMALL_TALK" | "DOCUMENT_QUESTION" | "MEMORY_QUESTION" | "MIXED",
  "confidence": 0.0 to 1.0,
  "reason": "brief explanation of why this intent is chosen"
}}`],
  ['human', `Classify this query. Recent context:\n{recentContext}\n\nUser Message: "{question}"`]
]);

module.exports = { routerPrompt };
