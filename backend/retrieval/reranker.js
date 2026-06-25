/**
 * Document + memory reranking layer.
 * Documents: cross-encoder (Xenova) with keyword fallback.
 * Memories: keyword + importance boost.
 */
const { crossEncoderRerank, keywordRerank } = require('./crossEncoderReranker');
const { getRetrievalConfig } = require('../config/retrievalConfig');

async function rerankDocuments(query, chunks, topN) {
  const cfg = getRetrievalConfig();
  const k = topN ?? cfg.rerankTopK;
  const { results, metrics } = await crossEncoderRerank(query, chunks, k);
  return { results, metrics };
}

function rerankMemories(query, memories, topN = 5) {
  if (!memories?.length) return [];

  const keywords = query.toLowerCase().split(/\W+/).filter(w => w.length > 3);

  return memories
    .map(mem => {
      const lower = (mem.content || '').toLowerCase();
      let boost = 0;
      keywords.forEach(kw => { boost += lower.split(kw).length - 1; });
      const finalScore = (mem.similarityScore || 0) + (mem.importance || 0) * 0.05 + boost;
      return { ...mem, finalScore, rerankScore: finalScore };
    })
    .sort((a, b) => b.finalScore - a.finalScore)
    .slice(0, topN);
}

/** Sync wrapper for backward compatibility — keyword only */
function rerankDocumentsSync(query, chunks, topN = 5) {
  return keywordRerank(query, chunks, topN);
}

module.exports = { rerankDocuments, rerankMemories, rerankDocumentsSync };
