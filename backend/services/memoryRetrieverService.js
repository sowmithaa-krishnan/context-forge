const { generateEmbedding } = require('../embedding');

/**
 * MEMORY RETRIEVER SERVICE
 *
 * All memory search is scoped by userId (not sessionId).
 * GLOBAL MEMORY MODE removes sessionId restriction but keeps userId filter.
 */

async function retrieveUserMemories(client, userId, userQuery, options = {}) {
  const {
    globalMode = false,
    currentSessionId = null,
    limit = globalMode ? 20 : 10
  } = options;

  try {
    let vector = await generateEmbedding(userQuery);
    if (vector instanceof Float32Array) vector = Array.from(vector);

    const collection = client.collections.get('ConversationMemory');

    // userId filter — cross-session per user, never isolated to one session
    const userFilter = collection.filter.byProperty('userId').equal(userId);

    const results = await collection.query.nearVector(vector, {
      limit,
      filters: userFilter,
      returnMetadata: ['score']
    });

    let memories = results.objects.map(obj => mapMemoryObject(obj));

    // Legacy fallback: records saved before userId was introduced
    if (memories.length === 0 && globalMode) {
      const legacyResults = await collection.query.nearVector(vector, {
        limit,
        returnMetadata: ['score']
      });
      memories = legacyResults.objects
        .map(obj => mapMemoryObject(obj))
        .filter(m => !m.userId || m.userId === userId);
    }

    // In non-global mode, deprioritize (don't exclude) current-session duplicates
    if (!globalMode && currentSessionId) {
      memories.sort((a, b) => {
        const aCurrent = a.sessionId === currentSessionId ? 1 : 0;
        const bCurrent = b.sessionId === currentSessionId ? 1 : 0;
        return bCurrent - aCurrent;
      });
    }

    const uniqueSessions = [...new Set(memories.map(m => m.sessionId))];
    console.log(`\n${globalMode ? '🌐 GLOBAL' : '👤 USER'} MEMORY SEARCH: Found ${memories.length} memories across ${uniqueSessions.length} sessions (userId: ${userId.slice(0, 8)}...)`);
    memories.forEach((m, i) => {
      console.log(`   [${i + 1}] Score: ${m.score.toFixed(4)} | Session: ${m.sessionId?.slice(0, 8)}... | ${m.role}: ${m.content.slice(0, 60)}...`);
    });

    return memories;
  } catch (err) {
    console.error('❌ User Memory Retrieval Error:', err);
    return [];
  }
}

function mapMemoryObject(obj) {
  return {
    uuid: obj.uuid,
    role: obj.properties.role,
    content: obj.properties.content,
    timestamp: obj.properties.timestamp,
    sessionId: obj.properties.sessionId,
    userId: obj.properties.userId || null,
    memoryFlag: obj.properties.memoryFlag || '',
    accessCount: obj.properties.accessCount || 0,
    score: obj.metadata?.score || 0
  };
}

/** @deprecated Use retrieveUserMemories — kept for backward compatibility */
async function retrieveRelevantMemories(client, sessionId, userQuery, userId = 'default-user') {
  return retrieveUserMemories(client, userId, userQuery, { globalMode: false, currentSessionId: sessionId, limit: 8 });
}

/** @deprecated Use retrieveUserMemories with globalMode: true */
async function retrieveGlobalMemories(client, userQuery, userId = 'default-user') {
  return retrieveUserMemories(client, userId, userQuery, { globalMode: true, limit: 20 });
}

module.exports = {
  retrieveUserMemories,
  retrieveRelevantMemories,
  retrieveGlobalMemories
};
