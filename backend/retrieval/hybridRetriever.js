const { vectorRetrieve } = require('./vectorRetrieverAdapter');
const { bm25Retrieve } = require('./bm25RetrieverAdapter');
const { weightedFusion } = require('./fusion/weightedFusion');
const { rrfFusion } = require('./fusion/rrfFusion');
const { getRetrievalConfig } = require('../config/retrievalConfig');
const {
  createRetrievalMetrics,
  finalizeRetrievalMetrics
} = require('../services/retrievalMetrics');

/**
 * Hybrid Retriever orchestration.
 * Modes: hybrid | vector | bm25
 * Fusion: weighted (default) | rrf
 */
async function hybridRetrieve(client, sessionId, query, options = {}) {
  const cfg = getRetrievalConfig(options);
  const {
    retrievalTopK = cfg.retrievalTopK,
    vectorTopK = cfg.retrievalTopK,
    bm25TopK = cfg.retrievalTopK,
    topK = cfg.rerankTopK,
    weights = { vector: cfg.vectorWeight, bm25: cfg.bm25Weight },
    strategy = cfg.fusionStrategy,
    retrievalMode = options.retrievalMode || 'hybrid',
    rrfK = cfg.rrfK,
    returnMetrics = false
  } = options;

  const metrics = createRetrievalMetrics();
  metrics.strategy = retrievalMode;
  metrics.fusionStrategy = strategy;
  metrics.weights = weights;

  let vectorResults = [];
  let bm25Results = [];

  if (retrievalMode === 'vector' || retrievalMode === 'hybrid') {
    const vStart = Date.now();
    vectorResults = await vectorRetrieve(client, sessionId, query, { topK: vectorTopK });
    metrics.vectorMs = Date.now() - vStart;
    metrics.vectorCount = vectorResults.length;
  }

  if (retrievalMode === 'bm25' || retrievalMode === 'hybrid') {
    const bStart = Date.now();
    bm25Results = await bm25Retrieve(client, sessionId, query, { topK: bm25TopK });
    metrics.bm25Ms = Date.now() - bStart;
    metrics.bm25Count = bm25Results.length;
  }

  const fusionStart = Date.now();
  let fused = [];

  if (retrievalMode === 'vector') {
    fused = vectorResults.slice(0, topK).map(r => ({
      content: r.content,
      fileName: r.fileName,
      chunkIndex: r.chunkIndex,
      sessionId: r.sessionId,
      fusedScore: r.score,
      sources: ['vector']
    }));
  } else if (retrievalMode === 'bm25') {
    fused = bm25Results.slice(0, topK).map(r => ({
      content: r.content,
      fileName: r.fileName,
      chunkIndex: r.chunkIndex,
      sessionId: r.sessionId,
      fusedScore: r.score,
      sources: ['bm25']
    }));
  } else if (strategy === 'rrf') {
    fused = rrfFusion([vectorResults, bm25Results], { k: rrfK }, topK);
  } else {
    fused = weightedFusion(vectorResults, bm25Results, weights, topK);
  }

  metrics.fusionMs = Date.now() - fusionStart;
  metrics.fusedCount = fused.length;

  const results = fused.map((f, idx) => ({
    content: f.content,
    fileName: f.fileName,
    chunkIndex: f.chunkIndex,
    sessionId: f.sessionId,
    similarityScore: f.fusedScore,
    rank: idx + 1,
    sources: f.sources || [f.source || 'hybrid'],
    retrieval_source: (f.sources || [])[0] || 'hybrid',
    retrieval_method: formatRetrievalMethod(f.sources)
  }));

  const finalMetrics = finalizeRetrievalMetrics(metrics, {
    query: query.slice(0, 80),
    sessionId: sessionId ? sessionId.slice(0, 8) : 'global'
  });

  console.log(
    `🔎 HYBRID [${retrievalMode}/${strategy}]: vec=${metrics.vectorCount} bm25=${metrics.bm25Count} → ${results.length} (${finalMetrics.totalMs}ms)`
  );

  if (returnMetrics) {
    return { results, metrics: finalMetrics };
  }
  return results;
}

function formatRetrievalMethod(sources = []) {
  if (sources.includes('vector') && sources.includes('bm25')) return 'Hybrid (Vec+BM25)';
  if (sources.includes('bm25')) return 'BM25 Keyword';
  if (sources.includes('vector')) return 'Vector Search';
  return 'Hybrid';
}

module.exports = { hybridRetrieve };
