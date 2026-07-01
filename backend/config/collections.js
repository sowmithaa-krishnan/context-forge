/**
 * Weaviate collection names — memory is NEVER mixed with document chunks.
 */
module.exports = {
  DOCUMENTS: 'Documents',
  MEMORY: 'Memory',
  MESSAGES: 'Messages',
  SESSIONS: 'Sessions',
  // Legacy collections (read fallback / upload compat)
  LEGACY_DOCUMENTS: 'LearningDocuments',
  LEGACY_SESSIONS: 'ChatSessions',
  LEGACY_MESSAGES: 'ChatMessages',
  TRACES: 'PipelineTraces',
  REQUEST_METRICS: 'RequestMetrics'
};
