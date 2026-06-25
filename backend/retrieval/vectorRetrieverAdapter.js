const { generateEmbedding } = require('../embedding');
const cache = require('../services/cacheService');
const COLLECTIONS = require('../config/collections');

async function vectorRetrieve(client, sessionId, query, options = {}) {
  const { topK = 50 } = options;
  try {
    let vectorArray = cache.get(query);
    if (!vectorArray) {
      const vector = await generateEmbedding(query);
      vectorArray = Array.from(vector);
      cache.set(query, vectorArray);
    }

    const collection = client.collections.get(COLLECTIONS.DOCUMENTS);
    const queryOpts = {
      limit: topK,
      returnProperties: ['content', 'fileName', 'chunkIndex', 'sessionId'],
      returnMetadata: ['score']
    };
    if (sessionId) {
      queryOpts.filters = collection.filter.byProperty('sessionId').equal(sessionId);
    }

    const results = await collection.query.nearVector(vectorArray, queryOpts);

    return results.objects.map(obj => ({
      uuid: obj.uuid,
      content: obj.properties.content,
      fileName: obj.properties.fileName || '',
      chunkIndex: obj.properties.chunkIndex ?? 0,
      sessionId: obj.properties.sessionId,
      score: obj.metadata?.score ?? 0,
      source: 'vector'
    }));
  } catch (err) {
    console.error('⚠️ Vector retriever failed:', err.message);
    return [];
  }
}

module.exports = { vectorRetrieve };
