/**
 * Reciprocal Rank Fusion (RRF)
 * For each list, assign score = 1 / (k + rank). Sum across lists.
 */
function rrfFusion(lists = [], options = { k: 60 }, topK = 10) {
  const { k = 60 } = options;
  const scores = new Map();

  lists.forEach(list => {
    list.forEach((item, idx) => {
      const key = `${item.fileName}_${item.chunkIndex}`;
      const prev = scores.get(key) || { item, score: 0 };
      prev.score += 1 / (k + idx + 1);
      scores.set(key, prev);
    });
  });

  const merged = Array.from(scores.values()).map(v => ({
    content: v.item.content,
    fileName: v.item.fileName,
    chunkIndex: v.item.chunkIndex,
    sessionId: v.item.sessionId,
    fusedScore: v.score
  }));

  return merged.sort((a, b) => b.fusedScore - a.fusedScore).slice(0, topK);
}

module.exports = { rrfFusion };
