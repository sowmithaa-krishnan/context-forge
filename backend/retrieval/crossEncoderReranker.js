const { pipeline } = require('@xenova/transformers');
const { getRetrievalConfig } = require('../config/retrievalConfig');

let rerankerPipeline = null;
let loadFailed = false;

async function getRerankerPipeline() {
  if (loadFailed) return null;
  const cfg = getRetrievalConfig();
  if (!cfg.rerankerEnabled) return null;

  if (!rerankerPipeline) {
    try {
      console.log(`🔄 Loading cross-encoder reranker: ${cfg.rerankerModel}...`);
      rerankerPipeline = await pipeline('text-classification', cfg.rerankerModel);
      console.log('✅ Cross-encoder reranker loaded');
    } catch (err) {
      loadFailed = true;
      console.warn(`⚠️ Cross-encoder unavailable (${err.message}); keyword fallback active`);
      return null;
    }
  }
  return rerankerPipeline;
}

async function scorePair(pipe, query, content) {
  const truncated = (content || '').slice(0, 512);
  try {
    const output = await pipe(query, { text_pair: truncated });
    if (Array.isArray(output)) {
      const best = output.reduce((a, b) => (b.score > a.score ? b : a), output[0]);
      return best?.score ?? 0;
    }
    return output?.score ?? 0;
  } catch {
    const output = await pipe(`${query} [SEP] ${truncated}`);
    if (Array.isArray(output)) return output[0]?.score ?? 0;
    return output?.score ?? 0;
  }
}

/**
 * Cross-encoder rerank: score query-document pairs, return top-N.
 */
async function crossEncoderRerank(query, chunks, topN = 5) {
  if (!chunks?.length) return { results: [], metrics: { method: 'none', latencyMs: 0 } };

  const start = Date.now();
  const cfg = getRetrievalConfig();
  const pipe = await getRerankerPipeline();

  if (!pipe) {
    return {
      results: keywordRerank(query, chunks, topN),
      metrics: { method: 'keyword_fallback', latencyMs: Date.now() - start, model: null }
    };
  }

  const batchSize = cfg.rerankerBatchSize;
  const scored = [];

  for (let i = 0; i < chunks.length; i += batchSize) {
    const batch = chunks.slice(i, i + batchSize);
    const batchScores = await Promise.all(
      batch.map(async chunk => {
        const rerankScore = await scorePair(pipe, query, chunk.content);
        return { ...chunk, rerankScore, rerankMethod: 'cross_encoder' };
      })
    );
    scored.push(...batchScores);
  }

  const results = scored
    .sort((a, b) => b.rerankScore - a.rerankScore)
    .slice(0, topN);

  const latencyMs = Date.now() - start;
  console.log(`🎯 CROSS-ENCODER RERANK: ${chunks.length} → ${results.length} (${latencyMs}ms)`);

  return {
    results,
    metrics: {
      method: 'cross_encoder',
      model: cfg.rerankerModel,
      inputCount: chunks.length,
      outputCount: results.length,
      latencyMs,
      avgScoreMs: chunks.length ? latencyMs / chunks.length : 0
    }
  };
}

function keywordRerank(query, chunks, topN) {
  const keywords = query.toLowerCase().split(/\W+/).filter(w => w.length > 3);
  return chunks
    .map(chunk => {
      const lower = (chunk.content || '').toLowerCase();
      let score = chunk.similarityScore || 0;
      keywords.forEach(kw => { score += (lower.split(kw).length - 1) * 0.1; });
      return { ...chunk, rerankScore: score, rerankMethod: 'keyword' };
    })
    .sort((a, b) => b.rerankScore - a.rerankScore)
    .slice(0, topN);
}

module.exports = { crossEncoderRerank, keywordRerank, getRerankerPipeline };
