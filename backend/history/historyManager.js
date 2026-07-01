const Message = require('../models/Message');
const Session = require('../models/Session');
const crypto = require('crypto');

/**
 * Retrieves the N most recent messages for a specific session from MongoDB.
 */
async function getRecentMessages(_client, sessionId, n = 5) {
  try {
    const rawMessages = await Message.find({ sessionId })
                                     .sort({ timestamp: -1 })
                                     .limit(n);
    // Reverse so chronologically ordered
    const messages = rawMessages.reverse();

    return messages.map(msg => ({
      messageId: msg.messageId,
      role: msg.role,
      content: msg.content,
      timestamp: msg.timestamp,
      metadata: msg.metadata || {}
    }));
  } catch (err) {
    console.error('❌ History DB Error (getRecentMessages):', err);
    return [];
  }
}

/**
 * Stores back-to-back user/assistant exchanges into MongoDB.
 */
async function storeExchange(_client, sessionId, userId, userMessage, assistantMessage, userMeta = '{}', assistantMeta = '{}') {
  try {
    const current = new Date();
    
    // Check if session exists
    const session = await Session.findOne({ sessionId });
    if (!session) {
      await Session.create({ sessionId, userId, name: 'Chat', createdAt: current, updatedAt: current });
    } else {
      session.updatedAt = current;
      await session.save();
    }

    if (userMessage) {
      await Message.create({
        messageId: crypto.randomUUID(),
        sessionId,
        role: 'user',
        content: userMessage,
        timestamp: current,
        metadata: JSON.parse(userMeta)
      });
    }

    if (assistantMessage) {
      await Message.create({
        messageId: crypto.randomUUID(),
        sessionId,
        role: 'assistant',
        content: assistantMessage,
        timestamp: new Date(current.getTime() + 1), // strictly following
        metadata: JSON.parse(assistantMeta)
      });
    }
  } catch (err) {
    console.error('❌ History DB Error (storeExchange):', err);
  }
}

/**
 * Summarize conversation.
 */
async function summarizeConversation(groq, messages) {
  // To be used by Memory Agent if context length exceeds window (Phase 3 requirements)
  const fullText = messages.map(m => `${m.role}: ${m.content}`).join('\n');
  const prompt = `Summarize the following conversation strictly keeping only critical context:\n\n${fullText}`;
  try {
    const res = await groq.chat.completions.create({
      messages: [{ role: 'system', content: prompt }],
      model: 'llama-3.1-8b-instant',
      temperature: 0.3
    });
    return res.choices[0]?.message?.content || "";
  } catch (e) {
    return "";
  }
}

module.exports = { getRecentMessages, storeExchange, summarizeConversation };
