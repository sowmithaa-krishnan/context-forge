const { generateEmbedding } = require('../embedding');
const COLLECTIONS = require('../config/collections');
const { calculatePriorityScore } = require('../services/memoryScoringService');

const DUPLICATE_SIMILARITY_THRESHOLD = 0.92;

/**
 * Check if a semantically similar memory already exists for this user.
 */
async function isDuplicateMemory(client, userId, fact) {
  try {
    let vector = await generateEmbedding(fact);
    if (vector instanceof Float32Array) vector = Array.from(vector);

    const collection = client.collections.get(COLLECTIONS.MEMORY);
    const results = await collection.query.nearVector(vector, {
      limit: 3,
      filters: collection.filter.byProperty('userId').equal(userId),
      returnMetadata: ['score']
    });

    for (const obj of results.objects) {
      const existing = (obj.properties.content || '').toLowerCase().trim();
      const incoming = fact.toLowerCase().trim();
      const score = obj.metadata?.score ?? 0;

      if (existing === incoming || score >= DUPLICATE_SIMILARITY_THRESHOLD) {
        return true;
      }
    }
    return false;
  } catch (err) {
    console.warn('⚠️ Duplicate check failed:', err.message);
    return false;
  }
}

/**
 * Persist high-importance facts to the Memory collection (never Documents).
 */
async function saveMemories(client, userId, scoredFacts, sourceSessionId = '') {
  if (!scoredFacts?.length) return { saved: 0, skipped: 0 };

  const collection = client.collections.get(COLLECTIONS.MEMORY);
  let saved = 0;
  let skipped = 0;

  for (const { fact, importance } of scoredFacts) {
    try {
      if (await isDuplicateMemory(client, userId, fact)) {
        skipped++;
        continue;
      }

      let vector = await generateEmbedding(fact);
      if (vector instanceof Float32Array) vector = Array.from(vector);

      const now = new Date().toISOString();
      const priorityScore = calculatePriorityScore({
        importance,
        accessCount: 0,
        lastAccessed: now,
        pinned: false
      });

      await collection.data.insert({
        properties: {
          userId,
          content: fact,
          importance,
          timestamp: now,
          sourceSessionId,
          accessCount: 0,
          lastAccessed: now,
          pinned: false,
          priorityScore
        },
        vectors: vector
      });
      saved++;
      console.log(`💾 MEMORY SAVED [${importance}/10] (Priority Score: ${priorityScore}): ${fact.slice(0, 60)}...`);
    } catch (err) {
      console.error('❌ Failed to save memory:', err.message);
      skipped++;
    }
  }

  return { saved, skipped };
}

module.exports = {
  saveMemories,
  isDuplicateMemory
};
