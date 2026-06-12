const { v4: uuidv4 } = require('uuid');

/**
 * Service to handle chat session management in Weaviate.
 */

async function createSession(client, title = "New Chat") {
  try {
    const sessionId = uuidv4();
    const collection = client.collections.get('ChatSessions');
    
    await collection.data.insert({
      properties: {
        sessionId,
        title,
        createdAt: new Date().toISOString()
      }
    });

    console.log(`📂 Created session: ${sessionId}`);
    return { id: sessionId, title, createdAt: new Date().toISOString() };
  } catch (err) {
    console.error("❌ Error creating session:", err);
    throw err;
  }
}

async function getSessions(client) {
  try {
    const collection = client.collections.get('ChatSessions');
    const result = await collection.query.fetchObjects({
      sort: {
        sorts: [{ property: 'createdAt', ascending: false }]
      }
    });

    return result.objects.map(obj => ({
      id: obj.properties.sessionId,
      title: obj.properties.title,
      createdAt: obj.properties.createdAt
    }));
  } catch (err) {
    console.error("❌ Error getting sessions:", err);
    return [];
  }
}

async function updateSessionTitle(client, sessionId, newTitle) {
  try {
    const collection = client.collections.get('ChatSessions');
    
    // Find the object UUID (internal Weaviate ID) to perform update
    const result = await collection.query.fetchObjects({
      filters: collection.filter.byProperty('sessionId').equal(sessionId),
      limit: 1
    });

    if (result.objects.length > 0) {
      const weaviateId = result.objects[0].uuid;
      await collection.data.update({
        id: weaviateId,
        properties: { title: newTitle }
      });
      console.log(`📝 Updated title for session ${sessionId}`);
    }
  } catch (err) {
    console.warn("⚠️ Could not update session title:", err.message);
  }
}

async function deleteSession(client, sessionId) {
  try {
    const sessionsCol = client.collections.get('ChatSessions');
    const messagesCol = client.collections.get('ChatMessages');

    // 1. Delete associated Messages
    const msgs = await messagesCol.query.fetchObjects({
      filters: messagesCol.filter.byProperty('sessionId').equal(sessionId)
    });
    
    for (const msg of msgs.objects) {
      await messagesCol.data.deleteById(msg.uuid);
    }

    // 2. Delete the Session record
    const sess = await sessionsCol.query.fetchObjects({
      filters: sessionsCol.filter.byProperty('sessionId').equal(sessionId)
    });

    for (const s of sess.objects) {
      await sessionsCol.data.deleteById(s.uuid);
    }

    console.log(`🗑️ Deleted session and messages for ${sessionId}`);
  } catch (err) {
    console.error("❌ Error deleting session:", err);
    throw err;
  }
}

module.exports = { createSession, getSessions, updateSessionTitle, deleteSession };
