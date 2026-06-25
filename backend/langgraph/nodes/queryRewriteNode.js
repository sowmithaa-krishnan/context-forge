/**
 * NODE: Query Rewrite
 * Wraps: queryRewriteService.rewriteQuery + weaviateHistory
 */
const { rewriteQuery } = require('../../services/queryRewriteService');
const { createWeaviateMemory } = require('../../langchain/memory/weaviateHistory');

async function queryRewriteNode(state) {
  const { message, sessionId, userId, groq, client, emitEvent } = state;
  const start = Date.now();
  if (emitEvent) emitEvent('Query Rewrite', 'running', start);

  // Load conversation history
  const langchainHistory = createWeaviateMemory(client, sessionId, userId);
  const historyMessages = await langchainHistory.chatHistory.getMessages();
  const recentHistory = historyMessages.map(m => ({
    role: m._getType() === 'human' ? 'user' : 'assistant',
    content: m.content
  }));

  const rewrittenQuery = await rewriteQuery(groq, recentHistory, message);

  if (emitEvent) emitEvent('Query Rewrite', 'completed', start, {
    original: message, rewritten: rewrittenQuery
  });

  return { rewrittenQuery, recentHistory };
}

module.exports = { queryRewriteNode };
