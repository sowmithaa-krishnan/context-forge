const ConversationMemory = require('../models/ConversationMemory');

/**
 * Searches MongoDB for relevant memories using keyword matching and recency.
 * (Replaces Weaviate semantic search per Phase 3 requirements)
 */
async function retrieveMemories(_client, userId, query, topK = 5) {
  if (!userId || !query?.trim()) return [];

  try {
    // Basic keyword extraction to create a regex search
    const words = query.split(/\s+/).filter(w => w.length > 3).map(w => w.toLowerCase());
    
    let filter = { userId };
    if (words.length > 0) {
      const regexPattern = words.join('|');
      filter.content = { $regex: regexPattern, $options: 'i' };
    }

    // Retrieve matching memories
    let memories = await ConversationMemory.find(filter)
      .sort({ updatedAt: -1 })
      .limit(topK);

    // If we didn't find enough keyword matches, pad with the most recent general memories
    if (memories.length < topK) {
      const recentMemories = await ConversationMemory.find({ 
        userId, 
        _id: { $nin: memories.map(m => m._id) } 
      })
      .sort({ updatedAt: -1 })
      .limit(topK - memories.length);
      
      memories = memories.concat(recentMemories);
    }

    const formattedMemories = memories.map(obj => ({
      uuid: obj._id.toString(),
      userId: obj.userId,
      content: obj.content,
      type: obj.memoryType,
      category: obj.category || '',
      timestamp: obj.updatedAt,
      // Explainability fields
      retrieval_source: 'memory',
      retrieval_method: 'MongoDB Keyword/Recency Search'
    }));

    console.log(`🔍 MEMORY RETRIEVAL: ${formattedMemories.length} facts for user ${userId.slice(0, 8)}...`);

    // Update access count / timestamp for retrieved memories
    await Promise.all(formattedMemories.map(m => 
      ConversationMemory.findByIdAndUpdate(m.uuid, { updatedAt: new Date() })
    ));

    return formattedMemories;
  } catch (err) {
    console.error('❌ Memory retrieval error:', err);
    return [];
  }
}

/**
 * Save new extracted memory facts into MongoDB.
 */
async function storeMemoryFacts(userId, facts) {
  try {
    for (const fact of facts) {
      // Upsert to prevent duplicate facts
      await ConversationMemory.findOneAndUpdate(
        { userId, content: fact.content, memoryType: 'long_term' },
        { 
          userId, 
          content: fact.content, 
          category: fact.category,
          memoryType: 'long_term',
          updatedAt: new Date()
        },
        { upsert: true, new: true, setDefaultsOnInsert: true }
      );
    }
  } catch (err) {
    console.error('❌ Memory storage error:', err);
  }
}

module.exports = { retrieveMemories, storeMemoryFacts };
