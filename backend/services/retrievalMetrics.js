/**
 * Structured retrieval metrics — dashboard-ready hooks.
 */
const metricsBuffer = [];

function createRetrievalMetrics() {
  return {
    startTime: Date.now(),
    vectorCount: 0,
    bm25Count: 0,
    fusedCount: 0,
    strategy: 'hybrid',
    fusionStrategy: 'weighted',
    vectorMs: 0,
    bm25Ms: 0,
    fusionMs: 0,
    totalMs: 0,
    weights: { vector: 0.7, bm25: 0.3 }
  };
}

function finalizeRetrievalMetrics(m, extra = {}) {
  m.totalMs = Date.now() - m.startTime;
  const payload = { ...m, ...extra, timestamp: new Date().toISOString() };
  metricsBuffer.push(payload);
  if (metricsBuffer.length > 100) metricsBuffer.shift();
  return payload;
}

function getRecentRetrievalMetrics(limit = 20) {
  return metricsBuffer.slice(-limit);
}

module.exports = {
  createRetrievalMetrics,
  finalizeRetrievalMetrics,
  getRecentRetrievalMetrics
};
