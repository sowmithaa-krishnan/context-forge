const { generateEmbedding } = require('../embedding');

const EPISODIC_BOOST = parseFloat(process.env.EPISODIC_BOOST || '25');

/**
 * EPISODIC MEMORY (Pinned / Important Facts)
 * Persistent facts that do NOT decay. Always high priority at retrieval.
 */

async function pinMemory(client, userId, fact, importanceScore = 1.0, sourceSessionId = '') {
  let vector = await generateEmbedding(fact);
  if (vector instanceof Float32Array) vector = Array.from(vector);

  const collection = client.collections.get('EpisodicMemory');
  const timestamp = new Date().toISOString();

  const result = await collection.data.insert({
    properties: {
      userId,
      fact,
      importanceScore,
      timestamp,
      sourceSessionId,
      type: 'episodic_fact'
    },
    vectors: vector
  });

  console.log(`📌 PINNED episodic fact for user ${userId.slice(0, 8)}... (importance: ${importanceScore})`);
  return { id: result, userId, fact, importanceScore, timestamp };
}

async function fetchEpisodicMemories(client, userId, query = '', limit = 10) {
  try {
    const collection = client.collections.get('EpisodicMemory');
    const userFilter = collection.filter.byProperty('userId').equal(userId);

    let objects = [];

    if (query) {
      let vector = await generateEmbedding(query);
      if (vector instanceof Float32Array) vector = Array.from(vector);

      const results = await collection.query.nearVector(vector, {
        limit,
        filters: userFilter,
        returnMetadata: ['score']
      });
      objects = results.objects;
    } else {
      const results = await collection.query.fetchObjects({
        filters: userFilter,
        limit,
        sort: { sorts: [{ property: 'importanceScore', ascending: false }] }
      });
      objects = results.objects;
    }

    const facts = objects.map(obj => ({
      uuid: obj.uuid,
      layer: 'episodic',
      userId: obj.properties.userId,
      fact: obj.properties.fact,
      content: obj.properties.fact,
      importanceScore: obj.properties.importanceScore || 1,
      timestamp: obj.properties.timestamp,
      sourceSessionId: obj.properties.sourceSessionId || '',
      similarityScore: obj.metadata?.score || 1,
      episodicBoost: EPISODIC_BOOST,
      decayFactor: 1
    }));

    console.log(`📌 EPISODIC: ${facts.length} pinned facts`);
    return facts;
  } catch (err) {
    console.error('❌ Episodic memory fetch error:', err);
    return [];
  }
}

async function listPinnedFacts(client, userId) {
  return fetchEpisodicMemories(client, userId, '', 50);
}

async function deletePinnedFact(client, factId) {
  const collection = client.collections.get('EpisodicMemory');
  await collection.data.deleteById(factId);
}

module.exports = {
  EPISODIC_BOOST,
  pinMemory,
  fetchEpisodicMemories,
  listPinnedFacts,
  deletePinnedFact
};
