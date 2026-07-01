const { generateEmbedding } = require('../embedding');
const { applyDecayToMemories } = require('./memoryDecayService');

const MEMORY_TYPE = 'chat_memory';

/**
 * LONG-TERM MEMORY (Semantic Memory)
 * Weaviate vector store with hybrid retrieval + temporal decay.
 */

async function storeMessage(client, {
  userId,
  chatId,
  sessionId,
  role,
  content,
  timestamp,
  memoryFlag = ''
}) {
  let vector = await generateEmbedding(content);
  if (vector instanceof Float32Array) vector = Array.from(vector);

  const collection = client.collections.get('ConversationMemory');
  await collection.data.insert({
    properties: {
      userId,
      chatId: chatId || sessionId,
      sessionId,
      role,
      content,
      timestamp,
      memoryFlag,
      type: MEMORY_TYPE,
      accessCount: 0
    },
    vectors: vector
  });
}

async function retrieveLongTerm(client, userId, query, options = {}) {
  const {
    chatId = null,
    globalMode = false,
    limit = globalMode ? 20 : 12,
    alpha = 0.65
  } = options;

  try {
    let vector = await generateEmbedding(query);
    if (vector instanceof Float32Array) vector = Array.from(vector);

    const collection = client.collections.get('ConversationMemory');
    const userFilter = collection.filter.byProperty('userId').equal(userId);

    const results = await collection.query.hybrid(query, {
      vector,
      alpha,
      limit,
      filters: userFilter,
      returnMetadata: ['score']
    });

    let memories = results.objects.map(obj => ({
      uuid: obj.uuid,
      layer: 'long_term',
      role: obj.properties.role,
      content: obj.properties.content,
      timestamp: obj.properties.timestamp,
      sessionId: obj.properties.sessionId,
      chatId: obj.properties.chatId || obj.properties.sessionId,
      userId: obj.properties.userId,
      memoryFlag: obj.properties.memoryFlag || '',
      type: obj.properties.type || MEMORY_TYPE,
      accessCount: obj.properties.accessCount || 0,
      similarityScore: obj.metadata?.score || 0,
      score: obj.metadata?.score || 0
    }));

    if (memories.length === 0) {
      const legacy = await collection.query.hybrid(query, {
        vector,
        alpha,
        limit,
        returnMetadata: ['score']
      });
      memories = legacy.objects
        .map(obj => ({
          uuid: obj.uuid,
          layer: 'long_term',
          role: obj.properties.role,
          content: obj.properties.content,
          timestamp: obj.properties.timestamp,
          sessionId: obj.properties.sessionId,
          chatId: obj.properties.chatId || obj.properties.sessionId,
          userId: obj.properties.userId,
          memoryFlag: obj.properties.memoryFlag || '',
          type: obj.properties.type || MEMORY_TYPE,
          accessCount: obj.properties.accessCount || 0,
          similarityScore: obj.metadata?.score || 0,
          score: obj.metadata?.score || 0
        }))
        .filter(m => !m.userId || m.userId === userId);
    }

    const withDecay = applyDecayToMemories(memories);

    console.log(`📚 LONG-TERM: ${withDecay.length} chunks (global: ${globalMode})`);
    return withDecay;
  } catch (err) {
    console.error('❌ Long-term memory retrieval error:', err);
    return [];
  }
}

module.exports = {
  MEMORY_TYPE,
  storeMessage,
  retrieveLongTerm
};
