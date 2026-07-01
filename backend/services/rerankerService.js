/**
 * RERANKER SERVICE
 *
 * rerank()              — document chunks
 * rerankMemories()      — legacy memory reranking
 * rerankMemoryLayers()  — 3-layer unified scoring
 */

const { computeMemoryDecay } = require('./memoryDecayService');
const { EPISODIC_BOOST } = require('./episodicMemoryService');

const MEMORY_FLAG_BOOSTS = {
  pinned: 10,
  important: 8,
  task: 6,
  bug: 6
};

const CROSS_SESSION_BOOST = 15;
const USER_ROLE_BOOST = 2;
const ACCESS_COUNT_BOOST = 0.5;
const RECENCY_BOOST_MAX = 5;

async function rerank(groq, query, chunks, topN = 5) {
  if (!chunks || chunks.length === 0) return [];

  const queryKeywords = query.toLowerCase().split(/\W+/).filter(word => word.length > 3);

  const scoredChunks = chunks.map(chunk => {
    const lowerContent = (chunk.content || '').toLowerCase();
    let score = 0;
    queryKeywords.forEach(keyword => {
      score += lowerContent.split(keyword).length - 1;
    });
    return { ...chunk, rerankScore: score };
  });

  return scoredChunks
    .sort((a, b) => b.rerankScore - a.rerankScore)
    .slice(0, topN);
}

/**
 * Unified 3-layer reranking:
 * final_score = similarity_score × memory_decay + episodic_boost + recency_boost
 */
function rerankMemoryLayers(query, candidates, currentSessionId, topN = 10) {
  console.log("\n✅ rerankMemoryLayers() called");
  if (!candidates?.length) return [];

  const queryKeywords = query.toLowerCase().split(/\W+/).filter(word => word.length > 3);
  const now = Date.now();

  const scored = candidates.map(item => {
    const content = item.content || item.fact || '';
    const lowerContent = content.toLowerCase();

    let keywordScore = 0;
    queryKeywords.forEach(kw => {
      keywordScore += lowerContent.split(kw).length - 1;
    });

    const similarityScore = item.similarityScore ?? item.score ?? item.decayedScore ?? 0;
    const decayFactor = item.decayFactor ?? computeMemoryDecay(item.timestamp);
    const memoryDecay = item.layer === 'episodic' ? 1 : decayFactor;

    let episodicBoost = 0;
    if (item.layer === 'episodic') {
      episodicBoost = EPISODIC_BOOST * (item.importanceScore || 1);
    }

    const ageHours = item.timestamp
      ? (now - new Date(item.timestamp).getTime()) / (1000 * 60 * 60)
      : 999;
    const recencyBoost = Math.max(0, RECENCY_BOOST_MAX - ageHours / 24);

    let crossSessionBoost = 0;
    const sid = item.sessionId || item.chatId;
    if (sid && sid !== currentSessionId) {
      crossSessionBoost = CROSS_SESSION_BOOST;
    }

    let flagBoost = 0;
    const flag = (item.memoryFlag || '').toLowerCase();
    if (flag && MEMORY_FLAG_BOOSTS[flag]) {
      flagBoost = MEMORY_FLAG_BOOSTS[flag];
    }

    const accessBoost = (item.accessCount || 0) * ACCESS_COUNT_BOOST;
    const roleBoost = item.role === 'user' ? USER_ROLE_BOOST : 0;

    const finalScore =
      similarityScore * memoryDecay +
      episodicBoost +
      recencyBoost +
      crossSessionBoost +
      flagBoost +
      accessBoost +
      roleBoost +
      keywordScore;

    return {
      ...item,
      content,
      similarityScore,
      decayFactor,
      memoryDecay,
      episodicBoost,
      recencyBoost,
      finalScore,
      rerankScore: finalScore,
      isCrossSession: crossSessionBoost > 0
    };
  });

  console.log("\n==============================");
  console.log("🧮 SCORES BEFORE SORT");
  console.log("==============================");

  scored.forEach((m, i) => {
    console.log(
`[${i + 1}]
layer=${m.layer}
similarity=${m.similarityScore}
decay=${m.memoryDecay}
episodicBoost=${m.episodicBoost}
recencyBoost=${m.recencyBoost}
finalScore=${m.finalScore}
content=${(m.content || '').slice(0, 60)}
`);
  });

  const ranked = scored
    .sort((a, b) => b.finalScore - a.finalScore)
    .slice(0, topN);

  console.log("\n==============================");
  console.log("🏆 AFTER RERANK");
  console.log("==============================");

  ranked.forEach((m, i) => {
    console.log(
`Rank ${i + 1}
finalScore=${m.finalScore.toFixed(2)}
layer=${m.layer}
content=${(m.content || '').slice(0, 60)}
`);
  });

  console.log(`\n🎯 3-LAYER RERANK: top ${ranked.length} from ${candidates.length} candidates`);
  ranked.forEach((m, i) => {
    console.log(`   [${i + 1}] final=${m.finalScore.toFixed(2)} | layer=${m.layer} | decay=${m.memoryDecay?.toFixed(3)} | episodic=${m.episodicBoost} | ${(m.content || '').slice(0, 45)}...`);
  });

  return ranked;
}

/** Legacy reranker — delegates to unified scorer */
function rerankMemories(query, memories, currentSessionId, topN = 10) {
  const normalized = memories.map(m => ({
    ...m,
    layer: m.layer || 'long_term',
    similarityScore: m.score ?? m.similarityScore ?? 0
  }));
  return rerankMemoryLayers(query, normalized, currentSessionId, topN);
}

module.exports = { rerank, rerankMemories, rerankMemoryLayers };
