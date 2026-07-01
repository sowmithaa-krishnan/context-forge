/**
 * Search agent placeholder.
 * This prepares routing for future live search integration with minimal changes.
 */
async function searchAgentNode(state) {
  const { emitEvent } = state;
  const start = Date.now();
  if (emitEvent) emitEvent('Search Agent', 'completed', start, {
    reason: 'Placeholder route prepared for future live search integration.'
  });

  return {
    workflowMetadata: {
      ...(state.workflowMetadata || {}),
      selectedAgent: 'search-agent',
      searchPlaceholder: true
    }
  };
}

module.exports = { searchAgentNode };
