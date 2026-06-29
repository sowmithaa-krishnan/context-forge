/**
 * LANGGRAPH SHARED STATE SCHEMA
 *
 * Defines the GraphState annotation for the RAG pipeline workflow.
 * Each node reads from and writes to this shared state.
 */

const { Annotation } = require('@langchain/langgraph');

const GraphState = Annotation.Root({
  // Input
  query: Annotation({ reducer: (_, b) => b, default: () => '' }),
  sessionId: Annotation({ reducer: (_, b) => b, default: () => null }),
  userId: Annotation({ reducer: (_, b) => b, default: () => 'default-user' }),
  message: Annotation({ reducer: (_, b) => b, default: () => '' }),

  // Stage 1: Intent Classification
  intent: Annotation({ reducer: (_, b) => b, default: () => null }),
  intentConfidence: Annotation({ reducer: (_, b) => b, default: () => 0 }),
  selectedRoute: Annotation({ reducer: (_, b) => b, default: () => 'DIRECT_LLM' }),
  selectedWorkflow: Annotation({ reducer: (_, b) => b, default: () => 'general' }),
  classification: Annotation({ reducer: (_, b) => b, default: () => null }),
  workflowMetadata: Annotation({ reducer: (a, b) => ({ ...a, ...b }), default: () => ({}) }),

  // Stage 2: Query Rewrite
  rewrittenQuery: Annotation({ reducer: (_, b) => b, default: () => '' }),
  recentHistory: Annotation({ reducer: (_, b) => b, default: () => [] }),

  // Stage 3: Retrieval Plan
  retrievalPlan: Annotation({ reducer: (_, b) => b, default: () => null }),

  // Stage 4: Retrieval Results
  memoryResults: Annotation({ reducer: (_, b) => b, default: () => [] }),
  documentResults: Annotation({ reducer: (_, b) => b, default: () => [] }),
  parallelResult: Annotation({ reducer: (_, b) => b, default: () => null }),

  // Stage 5: Reranking
  rerankedDocuments: Annotation({ reducer: (_, b) => b, default: () => [] }),
  rerankedMemories: Annotation({ reducer: (_, b) => b, default: () => [] }),
  rerankMetrics: Annotation({ reducer: (_, b) => b, default: () => null }),

  // Stage 6: Compression
  compressedDocs: Annotation({ reducer: (_, b) => b, default: () => [] }),
  compressionRatio: Annotation({ reducer: (_, b) => b, default: () => 0 }),

  // Stage 7: Token Budget
  finalChunks: Annotation({ reducer: (_, b) => b, default: () => [] }),
  finalMemories: Annotation({ reducer: (_, b) => b, default: () => [] }),
  finalHistory: Annotation({ reducer: (_, b) => b, default: () => [] }),
  budgetResult: Annotation({ reducer: (_, b) => b, default: () => null }),

  // Stage 8: Prompt
  systemPrompt: Annotation({ reducer: (_, b) => b, default: () => '' }),

  // Stage 9: Response
  answer: Annotation({ reducer: (_, b) => b, default: () => '' }),
  generationTime: Annotation({ reducer: (_, b) => b, default: () => 0 }),

  // Stage 10: Verification
  evaluation: Annotation({ reducer: (_, b) => b, default: () => null }),
  verifiedConfidence: Annotation({ reducer: (_, b) => b, default: () => 0 }),

  // Phase 2: Confidence
  confidenceResult: Annotation({ reducer: (_, b) => b, default: () => null }),

  // Phase 3: Source Attribution
  sourceAttribution: Annotation({ reducer: (_, b) => b, default: () => [] }),

  // Timing
  startTime: Annotation({ reducer: (_, b) => b, default: () => 0 }),
  stageTimings: Annotation({ reducer: (a, b) => ({ ...a, ...b }), default: () => ({}) }),

  // Error tracking (Phase 7)
  errors: Annotation({
    reducer: (a, b) => (b ? [...(a || []), b] : (a || [])),
    default: () => []
  }),

  // Stream callback (passed by chatRoute for SSE emit)
  emitEvent: Annotation({ reducer: (_, b) => b, default: () => null }),
  res: Annotation({ reducer: (_, b) => b, default: () => null }),
  groq: Annotation({ reducer: (_, b) => b, default: () => null }),
  client: Annotation({ reducer: (_, b) => b, default: () => null }),
  traceId: Annotation({ reducer: (_, b) => b, default: () => null }),
  hasDocs: Annotation({ reducer: (_, b) => b, default: () => false }),
  sessionSummaries: Annotation({ reducer: (_, b) => b, default: () => [] }),
  finalPipeline: Annotation({ reducer: (_, b) => b, default: () => null }),
  sources: Annotation({ reducer: (_, b) => b, default: () => [] }),
  sourceSummary: Annotation({ reducer: (_, b) => b, default: () => null }),
  explainability: Annotation({ reducer: (_, b) => b, default: () => null }),
  strictDocumentMode: Annotation({ reducer: (_, b) => b, default: () => false }),

  // Multi-agent tracking
  agentExecutions: Annotation({
    reducer: (a, b) => [...(a || []), ...(Array.isArray(b) ? b : b ? [b] : [])],
    default: () => []
  }),
  activeAgent: Annotation({ reducer: (_, b) => b, default: () => null })
});

module.exports = { GraphState };
