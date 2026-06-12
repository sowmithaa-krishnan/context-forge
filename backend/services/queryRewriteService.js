async function rewriteQuery(groq, history, message) {
  if (!history || history.length === 0) return message;

  try {
    const response = await groq.chat.completions.create({
      model: "llama-3.3-70b-versatile",
      messages: [
        {
          role: "system",
          content: `You are a query rewriter. Your goal is to rewrite the user's latest question into a standalone version that incorporates relevant context from the chat history. 
          
          Guidelines:
          1. If the current question depends on previous messages (e.g., uses pronouns like 'it', 'they', 'that'), rewrite it to be specific.
          2. If the current question is already standalone, do not change it significantly.
          3. Return ONLY the rewritten question, no explanation.`
        },
        ...history.map(m => ({ role: m.role === 'user' ? 'user' : 'assistant', content: m.content })),
        { role: "user", content: `Rewrite this: ${message}` }
      ],
      temperature: 0
    });

    const rewritten = response.choices[0]?.message?.content?.trim();
    console.log(`🔄 REWRITTEN: "${message}" -> "${rewritten}"`);
    return rewritten || message;
  } catch (err) {
    console.error("❌ REWRITE ERROR:", err.message);
    return message;
  }
}

module.exports = { rewriteQuery };
