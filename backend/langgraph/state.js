const { Annotation } = require('@langchain/langgraph');

const GraphState = Annotation.Root({
  // Core user inputs
  message: Annotation({ reducer: (_, b) => b, default: () => '' }),
  query: Annotation({ reducer: (_, b) => b, default: () => '' }),
  sessionId: Annotation({ reducer: (_, b) => b, default: () => null }),
  userId: Annotation({ reducer: (_, b) => b, default: () => 'default-user' }),
  
  // App infrastructure
  groq: Annotation({ reducer: (_, b) => b, default: () => null }),
  client: Annotation({ reducer: (_, b) => b, default: () => null }),
  res: Annotation({ reducer: (_, b) => b, default: () => null }),
  emitEvent: Annotation({ reducer: (_, b) => b, default: () => null }),
  traceId: Annotation({ reducer: (_, b) => b, default: () => null }),
  startTime: Annotation({ reducer: (_, b) => b, default: () => 0 }),
  
  // Pipeline tracking
  pipeline: Annotation({
    reducer: (a, b) => [...(a || []), ...(Array.isArray(b) ? b : b ? [b] : [])],
    default: () => []
  }),
  
  // Node Outputs
  intent: Annotation({ reducer: (_, b) => b, default: () => 'GENERAL' }),
  classification: Annotation({ reducer: (_, b) => b, default: () => null }),
  
  memoryResults: Annotation({ reducer: (_, b) => b, default: () => [] }),
  conversationHistory: Annotation({ reducer: (_, b) => b, default: () => [] }),
  toolResults: Annotation({ reducer: (_, b) => b, default: () => [] }),
  
  documentResults: Annotation({ reducer: (_, b) => b, default: () => [] }),
  hasDocs: Annotation({ reducer: (_, b) => b, default: () => false }),
  
  vectorSearchResults: Annotation({ reducer: (a, b) => [...(a||[]), ...(b||[])], default: () => [] }),
  
  rerankedDocuments: Annotation({ reducer: (_, b) => b, default: () => [] }),
  rerankedMemories: Annotation({ reducer: (_, b) => b, default: () => [] }),
  
  finalPrompt: Annotation({ reducer: (_, b) => b, default: () => '' }),
  promptTokens: Annotation({ reducer: (_, b) => b, default: () => 0 }),
  
  answer: Annotation({ reducer: (_, b) => b, default: () => '' }),
  generationTokens: Annotation({ reducer: (_, b) => b, default: () => 0 }),
  generationTime: Annotation({ reducer: (_, b) => b, default: () => 0 }),
  
  // Final states for outputs
  earlyExit: Annotation({ reducer: (_, b) => b, default: () => null })
});

module.exports = { GraphState };
