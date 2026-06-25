const { normalizeScores } = require('./normalizeScores');

function weightedFusion(vectorResults = [], bm25Results = [], weights = { vector: 0.7, bm25: 0.3 }, topK = 10) {
  const normVector = normalizeScores(vectorResults);
  const normBm25 = normalizeScores(bm25Results);
  const scores = new Map();

  function add(result, weight) {
    const key = `${result.fileName}_${result.chunkIndex}`;
    const prev = scores.get(key) || { item: result, score: 0, sources: new Set() };
    prev.score += (result.score || 0) * weight;
    prev.sources.add(result.source || 'unknown');
    scores.set(key, prev);
  }

  normVector.forEach(r => add(r, weights.vector ?? 0.5));
  normBm25.forEach(r => add(r, weights.bm25 ?? 0.5));

  const merged = Array.from(scores.values()).map(v => ({
    content: v.item.content,
    fileName: v.item.fileName,
    chunkIndex: v.item.chunkIndex,
    sessionId: v.item.sessionId,
    fusedScore: v.score,
    sources: Array.from(v.sources)
  }));

  return merged.sort((a, b) => b.fusedScore - a.fusedScore).slice(0, topK);
}

module.exports = { weightedFusion };
