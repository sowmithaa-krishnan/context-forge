/**
 * Central retrieval configuration — env overrides supported.
 */
const DEFAULTS = {
  // Fusion
  fusionStrategy: process.env.RETRIEVAL_FUSION || 'weighted', // weighted | rrf
  vectorWeight: parseFloat(process.env.RETRIEVAL_VECTOR_WEIGHT || '0.7'),
  bm25Weight: parseFloat(process.env.RETRIEVAL_BM25_WEIGHT || '0.3'),
  rrfK: parseInt(process.env.RETRIEVAL_RRF_K || '60', 10),

  // Candidate pool → rerank funnel
  retrievalTopK: parseInt(process.env.RETRIEVAL_TOP_K || '50', 10),
  rerankTopK: parseInt(process.env.RERANK_TOP_K || '5', 10),

  // BM25 index cache TTL (ms)
  bm25CacheTtlMs: parseInt(process.env.BM25_CACHE_TTL_MS || '300000', 10),

  // Cross-encoder reranker (Xenova)
  rerankerModel: process.env.RERANKER_MODEL || 'Xenova/ms-marco-MiniLM-L-6-v2',
  rerankerEnabled: process.env.RERANKER_ENABLED !== 'false',
  rerankerBatchSize: parseInt(process.env.RERANKER_BATCH_SIZE || '8', 10),

  minFusedScore: parseFloat(process.env.RETRIEVAL_MIN_SCORE || '0.01')
};

function getRetrievalConfig(overrides = {}) {
  const cfg = { ...DEFAULTS, ...overrides };
  const total = cfg.vectorWeight + cfg.bm25Weight;
  if (total > 0) {
    cfg.vectorWeight = cfg.vectorWeight / total;
    cfg.bm25Weight = cfg.bm25Weight / total;
  }
  return cfg;
}

module.exports = { DEFAULTS, getRetrievalConfig };
