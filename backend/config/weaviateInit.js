const COLLECTIONS = require('./collections');

async function initCollections(client) {
  // Documents — PDF chunks only (never mix with memory)
  if (!await client.collections.exists(COLLECTIONS.DOCUMENTS)) {
    await client.collections.create({
      name: COLLECTIONS.DOCUMENTS,
      vectorizer: 'none',
      properties: [
        { name: 'sessionId', dataType: 'text' },
        { name: 'content', dataType: 'text' },
        { name: 'fileName', dataType: 'text' },
        { name: 'documentId', dataType: 'text' },
        { name: 'chunkIndex', dataType: 'int' },
        { name: 'pageNumber', dataType: 'int' },
        { name: 'pageStartChar', dataType: 'int' },
        { name: 'pageEndChar', dataType: 'int' },
        { name: 'uploadedAt', dataType: 'text' }
      ]
    });
    console.log('📦 Created Documents collection');
  }

  // All other structured collections (MESSAGES, SESSIONS, MEMORY, TRACES, METRICS)
  // have been migrated to MongoDB as part of Phase 1 and 2.
}

module.exports = { initCollections };
