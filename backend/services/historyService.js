/**
 * Service to handle chat message persistence in Weaviate.
 */

async function saveMessage(client, sessionId, role, content, fileName = "") {
  try {
    const collection = client.collections.get('ChatMessages');
    await collection.data.insert({
      properties: {
        sessionId,
        role,
        content,
        timestamp: new Date().toISOString(),
        fileName
      }
    });
    console.log(`💾 Saved ${role} message for session ${sessionId}`);
  } catch (err) {
    console.error("❌ Error saving message:", err);
    throw err;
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
      timestamp: obj.properties.timestamp
    }));

  } catch (err) {
    console.error("❌ Error loading messages:", err);
    return [];
  }
}


module.exports = { saveMessage, loadMessages };
