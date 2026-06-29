/**
 * Programming agent — code-focused path, no document retrieval.
 */
async function programmingAgentNode(state) {
  const { emitEvent } = state;
  const start = Date.now();
  if (emitEvent) {
    emitEvent('Programming Agent', 'completed', start, {
      reason: 'Programming workflow — direct LLM with code-assist system behavior.'
    });
  }
  return {
    workflowMetadata: {
      ...(state.workflowMetadata || {}),
      selectedAgent: 'programming-agent',
      agentReason: 'Code generation, debugging, or programming explanation.',
      skipDocumentRetrieval: true
    },
    documentResults: [],
    memoryResults: state.memoryResults || []
  };
}

module.exports = { programmingAgentNode };
