const { ChatPromptTemplate, MessagesPlaceholder } = require('@langchain/core/prompts');

/**
 * QUERY REWRITE PROMPT TEMPLATE
 *
 * Rewrites a user's latest question into a standalone version
 * that incorporates relevant context from the conversation history.
 */
const queryRewritePrompt = ChatPromptTemplate.fromMessages([
  ['system', `You are a query rewriter for a RAG system. Your goal is to rewrite the user's latest question into a standalone version that incorporates relevant context from the chat history.

Guidelines:
1. If the current question depends on previous messages (e.g., uses pronouns like 'it', 'they', 'that'), rewrite it to be specific.
2. If the current question is already standalone, do not change it significantly.
3. Preserve the user's original intent completely.
4. Return ONLY the rewritten question, no explanation.`],
  new MessagesPlaceholder('history'),
  ['human', 'Rewrite this question to be standalone: {question}']
]);

module.exports = { queryRewritePrompt };
