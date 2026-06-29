/**
 * Document agent — triggers retrieval subgraph preparation.
 */
async function documentAgentNode(state) {
  const { emitEvent, retrievalPlan } = state;
  const start = Date.now();
  if (emitEvent) {
    emitEvent('Document Agent', 'completed', start, {
      reason: 'Document workflow — hybrid retrieval against uploaded files.'
    });
  }
  return {
    workflowMetadata: {
      ...(state.workflowMetadata || {}),
      selectedAgent: 'document-agent',
      agentReason: 'Answer requires uploaded document context.'
    },
    retrievalPlan: {
      ...(retrievalPlan || {}),
      enableDocumentRetrieval: true,
      enableMemoryRetrieval: false
    },
    strictDocumentMode: true
  };
}

module.exports = { documentAgentNode };
