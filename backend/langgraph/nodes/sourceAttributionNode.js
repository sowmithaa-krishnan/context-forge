/**
 * NODE: Source Attribution
 * Wraps: sourceAttributionService.buildSourceAttribution
 */
const { buildSourceAttribution, summarizeSources } = require('../../services/sourceAttributionService');

async function sourceAttributionNode(state) {
  const { finalChunks, sessionId } = state;
  const chunks = finalChunks || [];

  const sourceAttribution = buildSourceAttribution(chunks, sessionId);
  const sourceSummary = summarizeSources(sourceAttribution);

  return { sourceAttribution, sourceSummary };
}

module.exports = { sourceAttributionNode };
