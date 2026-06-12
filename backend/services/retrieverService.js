const { generateEmbedding } = require('../embedding');

async function retrieve(client, query, activeFile) {
  try {
    const vector = await generateEmbedding(query);
    const vectorArray = Array.from(vector);
    
    const collection = client.collections.get('LearningDocuments');
    
    let queryOptions = {
      limit: 10, // Retrieve more for re-ranking
      returnProperties: ['content', 'fileName']
    };

    if (activeFile) {
      queryOptions.filters = collection.filter.byProperty('fileName').equal(activeFile);
    }

    const docs = await collection.query.nearVector(vectorArray, queryOptions);
    const chunks = docs?.objects?.map(obj => obj.properties?.content).filter(Boolean) || [];
    
    console.log(`🔎 RETRIEVED: Found ${chunks.length} candidate chunks`);
    return chunks;
  } catch (err) {
    console.error("❌ RETRIEVER ERROR:", err);
    return [];
  }
}

module.exports = { retrieve };
