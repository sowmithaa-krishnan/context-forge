/**
 * Math agent — calculations and symbolic math.
 */
async function mathAgentNode(state) {
  const { emitEvent } = state;
  const start = Date.now();
  if (emitEvent) {
    emitEvent('Math Agent', 'completed', start, {
      reason: 'Math workflow — calculation-focused response.'
    });
  }
  return {
    workflowMetadata: {
      ...(state.workflowMetadata || {}),
      selectedAgent: 'math-agent',
      agentReason: 'Mathematical calculation or equation solving.'
    }
  };
}

module.exports = { mathAgentNode };
