const shortTerm = require('./shortTermMemoryService');
const { retrieveLongTerm } = require('./longTermMemoryService');
const { fetchEpisodicMemories } = require('./episodicMemoryService');
const { rerankMemoryLayers } = require('./rerankerService');
const { loadMessages } = require('./historyService');

/**
 * MEMORY ROUTING PIPELINE
 *
 * User Query →
 *   Short-term buffer (last N msgs)
 *   Long-term hybrid retrieval + decay
 *   Episodic pinned facts
 * → Merge → Rerank → Top-K
 */
console.log("✅ memoryPipelineService.js called");
async function runMemoryPipeline(client, {
  userId,
  sessionId,
  query,
  isGlobalMemory = false,
  topK = 10
}) {
  // 1. Short-term working memory (hydrate from DB if cold)
  const shortTermMessages = await shortTerm.hydrateFromStore(
    sessionId,
    async (sid) => loadMessages(client, sid),
    shortTerm.DEFAULT_LIMIT
  );
  const workingContext = shortTerm.getWorkingContext(sessionId);

  // 2. Long-term semantic memory
  const longTermMemories = await retrieveLongTerm(client, userId, query, {
    chatId: sessionId,
    globalMode: isGlobalMemory,
    limit: isGlobalMemory ? 20 : 12
  });

  // 3. Episodic pinned facts (no decay)
  const episodicFacts = await fetchEpisodicMemories(client, userId, query, 8);

  // 4. Merge candidates for unified reranking
  const candidates = [
    ...longTermMemories.map(m => ({ ...m, layer: 'long_term' })),
    ...episodicFacts.map(f => ({
      ...f,
      layer: 'episodic',
      role: 'fact',
      content: f.fact
    }))
  ];

  // 5. Rerank → top-K
  console.log("\n==============================");
  console.log("📥 CANDIDATES BEFORE RERANK");
  console.log("==============================");

  candidates.forEach((c, i) => {
    console.log(
      `[${i + 1}] layer=${c.layer} | similarity=${c.similarityScore || c.score || 0} | content=${(c.content || c.fact || "").slice(0, 60)}`
    );
  });

  const ranked = rerankMemoryLayers(query, candidates, sessionId, topK);

  // Merged chronological view for logging / fallback
  const mergedMap = new Map();
  workingContext.forEach(msg => {
    mergedMap.set(`${msg.role}:${msg.content}`, { ...msg, sessionId, layer: 'short_term' });
  });
  ranked.forEach(m => {
    mergedMap.set(`${m.layer}:${m.content}`, m);
  });

  const mergedMemory = Array.from(mergedMap.values())
    .sort((a, b) => new Date(a.timestamp || 0) - new Date(b.timestamp || 0));

  console.log(`🔀 MEMORY PIPELINE: short=${workingContext.length} | long=${longTermMemories.length} | episodic=${episodicFacts.length} | ranked=${ranked.length}`);

  return {
    shortTerm: workingContext,
    recentMemory: workingContext,
    longTerm: longTermMemories,
    episodic: episodicFacts,
    semanticMemory: longTermMemories,
    ranked,
    rankedMemories: ranked,
    mergedMemory
  };
}

module.exports = { runMemoryPipeline };
