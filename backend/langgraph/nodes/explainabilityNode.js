/**
 * NODE: Explainability
 * Wraps: explainabilityService.annotateChunks/annotateMemories/buildExplainabilityPayload
 */
const {
  annotateChunks,
  annotateMemories,
  buildExplainabilityPayload
} = require('../../services/explainabilityService');

async function explainabilityNode(state) {
  const { finalChunks, finalMemories } = state;

  const annotatedChunks = annotateChunks(finalChunks || []);
  const annotatedMems = annotateMemories(finalMemories || []);
  const explainability = buildExplainabilityPayload(annotatedChunks, annotatedMems);

  return { explainability };
}

module.exports = { explainabilityNode };
