const { v4: uuidv4 } = require('uuid');
const COLLECTIONS = require('../config/collections');

async function createSession(client, title = 'New Chat', userId = 'default-user') {
  const sessionId = uuidv4();
  const createdAt = new Date().toISOString();

  const sessionProps = { sessionId, userId, title, createdAt };

  // Primary: Sessions collection
  try {
    await client.collections.get(COLLECTIONS.SESSIONS).data.insert({ properties: sessionProps });
  } catch (err) {
    console.warn('⚠️ Sessions insert:', err.message);
  }

  // Legacy: ChatSessions
  try {
    await client.collections.get(COLLECTIONS.LEGACY_SESSIONS).data.insert({ properties: sessionProps });
  } catch (err) {
    console.warn('⚠️ ChatSessions insert:', err.message);
  }

  console.log(`📂 Created session: ${sessionId}`);
  return { id: sessionId, title, userId, createdAt };
}

async function getSessions(client, userId = 'default-user') {
  try {
    const collection = client.collections.get(COLLECTIONS.SESSIONS);
    const result = await collection.query.fetchObjects({
      filters: collection.filter.byProperty('userId').equal(userId),
      sort: { sorts: [{ property: 'createdAt', ascending: false }] }
    });

    let sessions = result.objects.map(obj => ({
      id: obj.properties.sessionId,
      title: obj.properties.title,
      userId: obj.properties.userId,
      createdAt: obj.properties.createdAt
    }));

    if (sessions.length === 0) {
      const legacy = client.collections.get(COLLECTIONS.LEGACY_SESSIONS);
      const legacyResult = await legacy.query.fetchObjects({
        filters: legacy.filter.byProperty('userId').equal(userId),
        sort: { sorts: [{ property: 'createdAt', ascending: false }] }
      });
      sessions = legacyResult.objects.map(obj => ({
        id: obj.properties.sessionId,
        title: obj.properties.title,
        userId: obj.properties.userId,
        createdAt: obj.properties.createdAt
      }));
    }

    return sessions;
  } catch (err) {
    console.error('❌ Error getting sessions:', err);
    return [];
  }
}

async function updateSessionTitle(client, sessionId, newTitle) {
  for (const name of [COLLECTIONS.SESSIONS, COLLECTIONS.LEGACY_SESSIONS]) {
    try {
      const collection = client.collections.get(name);
      const result = await collection.query.fetchObjects({
        filters: collection.filter.byProperty('sessionId').equal(sessionId),
        limit: 1
      });
      if (result.objects.length > 0) {
        await collection.data.update({
          id: result.objects[0].uuid,
          properties: { title: newTitle }
        });
      }
    } catch (err) {
      console.warn(`⚠️ Title update (${name}):`, err.message);
    }
  }
}

async function deleteSession(client, sessionId) {
  const deleteBySession = async (collectionName) => {
    const col = client.collections.get(collectionName);
    const result = await col.query.fetchObjects({
      filters: col.filter.byProperty('sessionId').equal(sessionId)
    });
    for (const obj of result.objects) {
      await col.data.deleteById(obj.uuid);
    }
  };

  await deleteBySession(COLLECTIONS.MESSAGES);
  await deleteBySession(COLLECTIONS.LEGACY_MESSAGES);
  await deleteBySession(COLLECTIONS.DOCUMENTS);
  await deleteBySession(COLLECTIONS.LEGACY_DOCUMENTS);

  for (const name of [COLLECTIONS.SESSIONS, COLLECTIONS.LEGACY_SESSIONS]) {
    try {
      const col = client.collections.get(name);
      const sess = await col.query.fetchObjects({
        filters: col.filter.byProperty('sessionId').equal(sessionId)
      });
      for (const s of sess.objects) {
        await col.data.deleteById(s.uuid);
      }
    } catch (err) {
      console.warn(`⚠️ Session delete (${name}):`, err.message);
    }
  }

  console.log(`🗑️ Deleted session ${sessionId} (messages + documents; user Memory retained)`);
}

module.exports = { createSession, getSessions, updateSessionTitle, deleteSession };
