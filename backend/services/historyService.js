const { generateEmbedding } = require('../embedding');
const { storeMessage: storeLongTerm } = require('./longTermMemoryService');
const { pinMemory } = require('./episodicMemoryService');
const { pushMessage } = require('./shortTermMemoryService');
console.log("✅ historyService.js called");
const MEMORY_FLAG_PATTERNS = {
  pinned: /\b(important|don't forget|remember this|note that|pin this|my name is)\b/i,
  important: /\b(critical|essential|key point|must know|priority)\b/i,
  task: /\b(todo|task|action item|need to|remind me to|follow up)\b/i,
  bug: /\b(bug|error|issue|broken|fix|crash|fails)\b/i
};

const EPISODIC_AUTO_PIN_FLAGS = ['pinned', 'important'];

function detectMemoryFlag(content) {
  for (const [flag, pattern] of Object.entries(MEMORY_FLAG_PATTERNS)) {
    if (pattern.test(content)) return flag;
  }
  return '';
}

async function saveMessage(client, sessionId, role, content, userId = 'default-user', fileName = '') {
  try {
    const timestamp = new Date().toISOString();
    const memoryFlag = role === 'user' ? detectMemoryFlag(content) : '';

    const collection = client.collections.get('ChatMessages');
    await collection.data.insert({
      properties: {
        sessionId,
        chatId: sessionId,
        userId,
        role,
        content,
        timestamp,
        fileName,
        memoryFlag,
        type: 'chat_memory'
      }
    });

    await storeLongTerm(client, {
      userId,
      chatId: sessionId,
      sessionId,
      role,
      content,
      timestamp,
      memoryFlag
    });

  // Auto-pin episodic facts for high-signal user messages
    if (role === 'user' && EPISODIC_AUTO_PIN_FLAGS.includes(memoryFlag)) {
      const importance = memoryFlag === 'pinned' ? 1.5 : 1.2;
      await pinMemory(client, userId, content, importance, sessionId);
    }

    pushMessage(sessionId, { role, content, timestamp, memoryFlag });

    console.log(`💾 Saved ${role} message (short + long + episodic check, flag: ${memoryFlag || 'none'})`);
  } catch (err) {
    console.error('❌ Error saving message:', err);
    throw err;
  }
}

async function incrementMemoryAccessCounts(client, memories) {
  if (!memories?.length) return;

  try {
    const collection = client.collections.get('ConversationMemory');
    for (const memory of memories) {
      if (!memory.uuid || memory.layer === 'episodic') continue;
      const nextCount = (memory.accessCount || 0) + 1;
      await collection.data.update({
        id: memory.uuid,
        properties: { accessCount: nextCount }
      });
      memory.accessCount = nextCount;
    }
  } catch (err) {
    console.warn('⚠️ Could not increment memory access counts:', err.message);
  }
}

async function loadMessages(client, sessionId) {
  try {
    const collection = client.collections.get('ChatMessages');

    const result = await collection.query.fetchObjects({
      filters: collection.filter.byProperty('sessionId').equal(sessionId),
      sort: {
        sorts: [{ property: 'timestamp', ascending: true }]
      },
      limit: 100
    });

    return result.objects.map(obj => ({
      role: obj.properties.role,
      content: obj.properties.content,
      timestamp: obj.properties.timestamp,
      memoryFlag: obj.properties.memoryFlag || ''
    }));
  } catch (err) {
    console.error('❌ Error loading messages:', err);
    return [];
  }
}

module.exports = {
  saveMessage,
  loadMessages,
  incrementMemoryAccessCounts,
  detectMemoryFlag
};
