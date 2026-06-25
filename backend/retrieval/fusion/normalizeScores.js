/**
 * Min-max normalize scores within a single retriever result list to [0, 1].
 */
function normalizeScores(results = []) {
  if (!results.length) return [];
  const scores = results.map(r => r.score ?? 0);
  const min = Math.min(...scores);
  const max = Math.max(...scores);
  if (max === min) {
    return results.map(r => ({ ...r, score: 1, rawScore: r.score ?? 0 }));
  }
  const range = max - min;
  return results.map(r => ({
    ...r,
    score: ((r.score ?? 0) - min) / range,
    rawScore: r.score ?? 0
  }));
}

module.exports = { normalizeScores };
