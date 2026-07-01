const { generateEmbedding } = require('../embedding');
const COLLECTIONS = require('../config/collections');
const { retrieveMemories } = require('../memory/memoryRetriever');
const { retrieveDocuments } = require('../retrieval/documentRetriever');
const { rerankMemories, rerankDocuments } = require('../retrieval/reranker');
const { Filters } = require('weaviate-client');

/**
 * Perform cross-chat retrieval pipeline:
 * User Query → Search ChatMessages → Search Memory Collection → Search Weaviate → Merge Results → Rerank
 */
async function retrieveCrossChatContext(client, { userId, sessionId, query, strictDocumentMode, intent }) {
  if (!query?.trim()) {
    return { memories: [], documents: [] };
  }

  console.log(`\n🔄 CROSS-CHAT RETRIEVAL PIPELINE START`);
  console.log(`   Query: "${query}"`);

  // 1. Generate query embedding vector
  let queryVector = null;
  try {
    const vector = await generateEmbedding(query);
    queryVector = Array.from(vector);
  } catch (err) {
    console.error('❌ Failed to generate embedding for cross-chat search:', err.message);
  }

  // 2. Search ChatMessages (Messages collection, filtered by user, excluding current session)
  let pastMessages = [];
  if (queryVector) {
    try {
      const messagesCol = client.collections.get(COLLECTIONS.MESSAGES);
      const msgResults = await messagesCol.query.hybrid(query, {
        vector: queryVector,
        alpha: 0.5,
        limit: 8,
        filters: Filters.and(
          messagesCol.filter.byProperty('userId').equal(userId),
          messagesCol.filter.byProperty('sessionId').notEqual(sessionId)
        ),
        returnMetadata: ['score']
      });

      pastMessages = msgResults.objects.map(obj => ({
        uuid: obj.uuid,
        content: obj.properties.content,
        role: obj.properties.role,
        timestamp: obj.properties.timestamp,
        sessionId: obj.properties.sessionId,
        similarityScore: obj.metadata?.score ?? 0
      }));
      console.log(`   Fetched ${pastMessages.length} past messages cross-chat`);
    } catch (err) {
      console.error('❌ Messages cross-chat query error:', err.message);
    }
  }

  // 3. Search Memory Collection (uses retrieveMemories which updates access scores & sorts by priorityScore)
  const semanticMemories = await retrieveMemories(client, userId, query, 8);
  console.log(`   Fetched ${semanticMemories.length} semantic memories`);

  // 4. Search Weaviate (Documents collection, session-scoped)
  const isDocumentQuery = intent === 'DOCUMENT_QUESTION' || strictDocumentMode;
  const docLimit = isDocumentQuery ? 8 : 5;
  const documentChunks = await retrieveDocuments(client, sessionId, query, { topK: docLimit });
  console.log(`   Fetched ${documentChunks.length} document chunks for session`);

  // 5. Merge Strategy (Memories + Past Messages)
  const candidates = [];
  
  semanticMemories.forEach(m => {
    candidates.push({
      uuid: m.uuid,
      content: m.content,
      importance: m.importance,
      priorityScore: m.priorityScore || 5,
      timestamp: m.timestamp,
      type: 'memory',
      similarityScore: m.similarityScore
    });
  });

  pastMessages.forEach(msg => {
    candidates.push({
      uuid: msg.uuid,
      content: msg.content,
      importance: 5, // Default average importance
      priorityScore: 5, // Default average priority
      timestamp: msg.timestamp,
      type: 'past_message',
      role: msg.role,
      sessionId: msg.sessionId,
      similarityScore: msg.similarityScore
    });
  });

  // Deduplication based on normalized raw text content
  const dedupedMemories = [];
  const seenContent = new Set();
  
  for (const item of candidates) {
    const normalized = item.content.toLowerCase().trim().replace(/\s+/g, ' ');
    if (!seenContent.has(normalized)) {
      seenContent.add(normalized);
      
      // Format past messages as memory descriptions
      if (item.type === 'past_message') {
        const speaker = item.role === 'user' ? 'User' : 'Assistant';
        item.content = `In a past conversation, ${speaker} said: "${item.content}"`;
      }
      dedupedMemories.push(item);
    }
  }
  
  console.log(`   Merged and deduped memory candidates: ${candidates.length} → ${dedupedMemories.length}`);

  // 6. Reranking
  const rerankedMemories = rerankMemories(query, dedupedMemories, 5);
  const rerankedDocuments = rerankDocuments(query, documentChunks, isDocumentQuery ? 5 : 3);

  console.log(`🔄 CROSS-CHAT RETRIEVAL PIPELINE COMPLETE`);
  console.log(`   Final Memories: ${rerankedMemories.length} | Final Chunks: ${rerankedDocuments.length}\n`);

  return {
    memories: rerankedMemories,
    documents: rerankedDocuments
  };
}

module.exports = {
  retrieveCrossChatContext
};
