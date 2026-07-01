/**
 * NODE: Response Generator
 * Wraps: ragChain.stream via withGroqRetry (Phase 7)
 */
const { createRagChain } = require('../../langchain/chains/ragChain');
const { HumanMessage, AIMessage } = require('@langchain/core/messages');
const { withGroqRetry } = require('../../services/recoveryService');

async function responseGeneratorNode(state) {
  const {
    systemPrompt, finalHistory, rewrittenQuery, strictDocumentMode, emitEvent
  } = state;
  const start = Date.now();
  if (emitEvent) emitEvent('LLM Generation', 'running', start);

  const ragChain = createRagChain({ temperature: strictDocumentMode ? 0.1 : 0.7 });
  const question = rewrittenQuery || state.message || state.query || '';
  if (!question.trim()) {
    console.warn('⚠️ Response Generator received empty question; falling back to state.message or state.query.');
  }
  const chainInput = {
    systemPrompt,
    history: (finalHistory || []).map(m =>
      m.role === 'user' ? new HumanMessage(m.content) : new AIMessage(m.content)
    ),
    question
  };

  const completionStream = await withGroqRetry(() => ragChain.stream(chainInput));

  let fullAnswer = '';
  for await (const chunk of completionStream) {
    if (chunk) {
      fullAnswer += chunk;
      if (emitEvent) {
        // Emit chunk directly (this writes to SSE stream)
        const { res } = state;
        if (res) res.write(`data: ${JSON.stringify({ type: 'chunk', content: chunk })}\n\n`);
      }
    }
  }

  const generationTime = Date.now() - start;
  if (emitEvent) emitEvent('LLM Generation', 'completed', start, {
    model: 'llama-3.3-70b-versatile', generationTime
  });

  return { answer: fullAnswer, generationTime };
}

module.exports = { responseGeneratorNode };
