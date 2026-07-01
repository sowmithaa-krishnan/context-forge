const { buildConversationalSystemPrompt } = require('../prompts/chatPrompt');

/**
 * Build LLM messages array from merged conversational context.
 */
console.log("✅ contextBuilder.js called");
function buildContextMessages({
  systemPrompt,
  recentHistory = [],
  memoryResults = [],
  documentResults = [],
  userQuestion,
  strictDocumentMode = false
}) {
  const baseSystem = systemPrompt || buildConversationalSystemPrompt({
    memoryResults,
    documentResults,
    strictDocumentMode
  });

  const messages = [{ role: 'system', content: baseSystem }];

  // Recent conversation (short-term memory) — preserve order
  if (recentHistory.length > 0) {
    messages.push({
      role: 'system',
      content: '### Recent conversation ###\nThe following is the recent chat history in this session:'
    });

    for (const msg of recentHistory) {
      messages.push({
        role: msg.role === 'user' ? 'user' : 'assistant',
        content: msg.content
      });
    }
  }

  // Current question (if not already last in history)
  const last = recentHistory[recentHistory.length - 1];
  if (!last || last.role !== 'user' || last.content !== userQuestion) {
    messages.push({ role: 'user', content: userQuestion });
  }

  return messages;
}

module.exports = { buildContextMessages };
