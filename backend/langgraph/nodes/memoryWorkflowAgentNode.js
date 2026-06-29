/**
 * Memory agent — retrieves user memories and cross-session context.
 */
const { parallelRetrievalNode } = require('./parallelRetrievalNode');

async function memoryWorkflowAgentNode(state) {
  const { emitEvent, retrievalPlan } = state;
  const start = Date.now();
  if (emitEvent) emitEvent('Memory Agent', 'running', start);

  const plan = {
    ...(retrievalPlan || {}),
    enableMemoryRetrieval: true,
    enableDocumentRetrieval: false,
    retrievalTopK: retrievalPlan?.retrievalTopK || 10,
    rerankTopK: retrievalPlan?.rerankTopK || 5
  };

  const updates = await parallelRetrievalNode({ ...state, retrievalPlan: plan });

  if (emitEvent) {
    emitEvent('Memory Agent', 'completed', start, {
      memories: (updates.memoryResults || []).length,
      reason: 'Memory workflow — semantic + cross-session retrieval.'
    });
  }

  return {
    ...updates,
    workflowMetadata: {
      ...(state.workflowMetadata || {}),
      selectedAgent: 'memory-agent',
      agentReason: 'Previous conversation or user preference retrieval.'
    }
  };
}

module.exports = { memoryWorkflowAgentNode };
