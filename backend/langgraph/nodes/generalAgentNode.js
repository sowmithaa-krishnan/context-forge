/**
 * General agent node.
 * Handles general knowledge, conversational, educational, and conceptual questions.
 * It intentionally avoids retrieval unless the downstream context builder needs it.
 */
async function generalAgentNode(state) {
  const { emitEvent } = state;
  const start = Date.now();
  if (emitEvent) emitEvent('General Agent', 'completed', start, {
    reason: 'General assistance path selected; retrieval bypassed by design.'
  });

  return {
    workflowMetadata: {
      ...(state.workflowMetadata || {}),
      selectedAgent: 'general-agent',
      agentReason: 'General knowledge path selected.'
    }
  };
}

module.exports = { generalAgentNode };
