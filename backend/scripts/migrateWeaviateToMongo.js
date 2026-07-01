require('dotenv').config({ path: '../.env', override: true });
const mongoose = require('mongoose');
const weaviate = require('weaviate-client');
const connectDB = require('../config/db');
const Session = require('../models/Session');
const Message = require('../models/Message');

async function migrate() {
  await connectDB();
  console.log('Migrating Weaviate Data to MongoDB...');

  let client;
  try {
    client = await weaviate.connectToLocal();
  } catch(e) {
    console.error('Weaviate not accessible:', e);
    process.exit(1);
  }

  try {
    const sessionsCol = await client.collections.get('SESSIONS');
    const allSessions = await sessionsCol.query.fetchObjects();
    
    let sessionCount = 0;
    for (const weaviateSession of allSessions.objects) {
      if (!weaviateSession.properties) continue;
      
      const sId = weaviateSession.properties.sessionId;
      const uId = weaviateSession.properties.userId || 'default-user';
      
      const exists = await Session.findOne({ sessionId: sId });
      if (!exists) {
        await Session.create({
          sessionId: sId,
          userId: uId,
          name: weaviateSession.properties.name || 'Legacy Chat',
          createdAt: weaviateSession.properties.createdAt ? new Date(weaviateSession.properties.createdAt) : new Date(),
          updatedAt: weaviateSession.properties.updatedAt ? new Date(weaviateSession.properties.updatedAt) : new Date()
        });
        sessionCount++;
      }
    }
    console.log(`Migrated ${sessionCount} Sessions.`);

    const messagesCol = await client.collections.get('MESSAGES');
    const allMessages = await messagesCol.query.fetchObjects();
    
    let messageCount = 0;
    for (const weaviateMessage of allMessages.objects) {
      if (!weaviateMessage.properties) continue;
      
      const p = weaviateMessage.properties;
      // Use existing messageId if present, else Weaviate object UUID string representation if needed. Best effort.
      const mId = p.messageId || weaviateMessage.uuid; 
      
      const exists = await Message.findOne({ messageId: mId });
      if (!exists && p.sessionId && p.role && p.content) {
        await Message.create({
          messageId: mId,
          sessionId: p.sessionId,
          role: p.role,
          content: p.content,
          timestamp: p.timestamp ? new Date(p.timestamp) : new Date(),
          metadata: p.metadata ? JSON.parse(p.metadata) : {}
        });
        messageCount++;
      }
    }
    console.log(`Migrated ${messageCount} Messages.`);
    
    console.log('Migration Complete');
    
  } catch (error) {
    console.error('Migration error:', error);
  } finally {
    mongoose.connection.close();
    process.exit(0);
  }
}

migrate();
