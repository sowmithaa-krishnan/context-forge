/**
 * Reasoning agent — comparisons, architecture, planning.
 */
async function reasoningAgentNode(state) {
  const { emitEvent } = state;
  const start = Date.now();
  if (emitEvent) {
    emitEvent('Reasoning Agent', 'completed', start, {
      reason: 'Reasoning workflow — analytical response without mandatory retrieval.'
    });
  }
  return {
    workflowMetadata: {
      ...(state.workflowMetadata || {}),
      selectedAgent: 'reasoning-agent',
      agentReason: 'Logical reasoning, comparison, or design analysis.'
    }
  };
}

module.exports = { reasoningAgentNode };
