function buildPrompt(context, history, query) {
  const messages = [
    {
      role: "system",
      content: `You are ContextForge AI, a specialized document assistant. 
      Use the provided COMPRESSED CONTEXT and previous CONVERSATION HISTORY to answer the user's question.
      
      COMPRESSED CONTEXT:
      ${context || "NO DOCUMENT CONTEXT FOUND"}
      
      Guidelines:
      1. Prioritize the provided context for technical details.
      2. If the context doesn't contain the answer, use your general knowledge but clarify it's not in the documents.
      3. Be concise, professional, and helpful.`
    }
  ];

  // Add history
  if (history && history.length > 0) {
    messages.push(...history.map(m => ({
      role: m.role === 'user' ? 'user' : 'assistant',
      content: m.content
    })));
  }

  // Add current query
  messages.push({
    role: "user",
    content: query
  });

  return messages;
}

module.exports = { buildPrompt };
