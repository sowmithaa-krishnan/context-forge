/**
 * NODE: Query Rewrite
 * Uses LangChain queryRewriteChain (RunnableSequence) for rewriting.
 * Falls back to original queryRewriteService if chain fails.
 */
const { createQueryRewriteChain } = require('../../langchain/chains/queryRewriteChain');
const { createWeaviateMemory } = require('../../langchain/memory/weaviateHistory');
const { HumanMessage, AIMessage } = require('@langchain/core/messages');
const { rewriteQuery } = require('../../services/queryRewriteService');

async function queryRewriteNode(state) {
  const { message, sessionId, userId, groq, client, emitEvent } = state;
  const start = Date.now();
  if (emitEvent) emitEvent('Query Rewrite', 'running', start);

  // Load conversation history via LangChain WeaviateChatMessageHistory
  const langchainHistory = createWeaviateMemory(client, sessionId, userId);
  const historyMessages = await langchainHistory.chatHistory.getMessages();
  const recentHistory = historyMessages.map(m => ({
    role: m._getType() === 'human' ? 'user' : 'assistant',
    content: m.content
  }));

  let rewrittenQuery = message;
  let lcComponent = 'RunnableSequence | ChatGroq | StringOutputParser';

  if (recentHistory.length > 0) {
    try {
      // Primary: LangChain queryRewriteChain
      const chain = createQueryRewriteChain();
      const langchainMsgs = recentHistory.map(m =>
        m.role === 'user' ? new HumanMessage(m.content) : new AIMessage(m.content)
      );
      rewrittenQuery = await chain.invoke({
        question: message,
        history: langchainMsgs
      });
      console.log(`🔄 REWRITTEN (LangChain): "${message}" -> "${rewrittenQuery}"`);
    } catch (err) {
      console.warn('⚠️ LangChain rewrite failed, falling back to service:', err.message);
      // Fallback: original queryRewriteService
      rewrittenQuery = await rewriteQuery(groq, recentHistory, message);
      lcComponent = 'Fallback: queryRewriteService';
    }
  }

  if (emitEvent) emitEvent('Query Rewrite', 'completed', start, {
    original: message, rewritten: rewrittenQuery, lcComponent
  });

  return { rewrittenQuery, recentHistory };
}

module.exports = { queryRewriteNode };
