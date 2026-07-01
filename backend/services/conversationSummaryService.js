const { createSummaryChain } = require('../langchain/chains/summaryChain');
const { getRecentMessages } = require('../history/historyManager');
const { generateEmbedding } = require('../embedding');
const COLLECTIONS = require('../config/collections');

const SUMMARY_INTERVAL = 15; // Summarize every N messages
const TOKENS_PER_WORD = 1.3;  // Rough average for token estimation

/**
 * Feature 3: Conversation Summary Memory
 * Manages periodic summarization of conversation history.
 */

/**
 * Count total messages in a session.
 */
async function countSessionMessages(client, sessionId) {
  try {
    const collection = client.collections.get(COLLECTIONS.MESSAGES);
    const result = await collection.query.fetchObjects({
      filters: collection.filter.byProperty('sessionId').equal(sessionId),
      limit: 1000
    });
    return result.objects.length;
  } catch {
    return 0;
  }
}

/**
 * Determine if a summary should be generated for this session.
 * Fires when message count is a multiple of SUMMARY_INTERVAL.
 */
async function shouldSummarize(client, sessionId) {
  try {
    const count = await countSessionMessages(client, sessionId);
    return count > 0 && count % SUMMARY_INTERVAL === 0;
  } catch {
    return false;
  }
}

/**
 * Generate a structured conversation summary and store it in the Memory collection
 * as a special summary-type entry. This allows it to be retrieved alongside
 * regular memories during memory retrieval.
 */
async function generateAndStoreSummary(client, userId, sessionId) {
  try {
    console.log(`📝 SUMMARY MEMORY: Generating summary for session ${sessionId.slice(0, 8)}...`);

    // Fetch the last SUMMARY_INTERVAL messages
    const messages = await getRecentMessages(client, sessionId, SUMMARY_INTERVAL);
    if (messages.length < 3) {
      console.log('📝 SUMMARY MEMORY: Not enough messages to summarize.');
      return null;
    }

    // Format conversation for the LLM
    const conversationHistory = messages.map(m =>
      `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.content}`
    ).join('\n\n');

    const summaryChain = createSummaryChain();
    const result = await summaryChain.invoke({
      messageCount: messages.length,
      conversationHistory
    });

    // Validate output shape
    const summary = result.summary || '';
    const keyTopics = Array.isArray(result.key_topics) ? result.key_topics : [];
    const userGoals = Array.isArray(result.user_goals) ? result.user_goals : [];
    const importantEvents = Array.isArray(result.important_events) ? result.important_events : [];

    if (!summary) {
      console.warn('📝 SUMMARY MEMORY: Empty summary generated, skipping storage.');
      return null;
    }

    // Build a rich content string for embedding and retrieval
    const contentForStorage = `[CONVERSATION SUMMARY] ${summary}
Key Topics: ${keyTopics.join(', ')}.
User Goals: ${userGoals.join(', ')}.
Important Events: ${importantEvents.join(', ')}.`;

    // Embed the summary
    let vector = await generateEmbedding(contentForStorage);
    if (vector instanceof Float32Array) vector = Array.from(vector);

    const now = new Date().toISOString();
    const collection = client.collections.get(COLLECTIONS.MEMORY);

    await collection.data.insert({
      properties: {
        userId,
        content: contentForStorage,
        importance: 8, // Summaries are high importance
        timestamp: now,
        sourceSessionId: sessionId,
        accessCount: 0,
        lastAccessed: now,
        pinned: false,
        priorityScore: 8,
        memoryType: 'summary', // Tag to identify summaries
        summaryMeta: JSON.stringify({ keyTopics, userGoals, importantEvents, messageCount: messages.length })
      },
      vectors: vector
    });

    console.log(`✅ SUMMARY MEMORY: Stored summary for ${messages.length} messages (user: ${userId.slice(0, 8)}...)`);

    return {
      summary,
      key_topics: keyTopics,
      user_goals: userGoals,
      important_events: importantEvents,
      messageCount: messages.length,
      contentLength: contentForStorage.length
    };
  } catch (err) {
    console.error('❌ SUMMARY MEMORY: Generation/storage failed:', err.message);
    return null;
  }
}

/**
 * Retrieve all stored conversation summaries for this user.
 * Summaries are identified by the memoryType property.
 */
async function getSessionSummaries(client, userId) {
  try {
    const collection = client.collections.get(COLLECTIONS.MEMORY);
    const result = await collection.query.fetchObjects({
      filters: collection.filter.byProperty('userId').equal(userId),
      limit: 100
    });

    const summaries = result.objects
      .filter(obj => obj.properties.memoryType === 'summary')
      .map(obj => ({
        uuid: obj.uuid,
        content: obj.properties.content,
        timestamp: obj.properties.timestamp,
        sourceSessionId: obj.properties.sourceSessionId || '',
        summaryMeta: (() => {
          try { return JSON.parse(obj.properties.summaryMeta || '{}'); } catch { return {}; }
        })()
      }));

    return summaries;
  } catch (err) {
    console.error('⚠️ SUMMARY MEMORY: Could not retrieve summaries:', err.message);
    return [];
  }
}

/**
 * Estimate token savings from using summaries vs. raw messages.
 * Returns metrics for the dashboard display.
 */
function estimateSummaryTokenSavings(rawMessageCount, summaries) {
  // Rough estimate: avg 50 words per message = ~65 tokens each
  const avgTokensPerMessage = 65;
  const rawTokens = rawMessageCount * avgTokensPerMessage;

  // Each stored summary is much shorter
  const summaryTokens = summaries.reduce((sum, s) => {
    const wordCount = (s.content || '').split(/\s+/).length;
    return sum + Math.round(wordCount * TOKENS_PER_WORD);
  }, 0);

  const savedTokens = Math.max(0, rawTokens - summaryTokens);
  const reductionPct = rawTokens > 0 ? Math.round((savedTokens / rawTokens) * 100) : 0;

  return { rawTokens, summaryTokens, savedTokens, reductionPct };
}

module.exports = {
  shouldSummarize,
  generateAndStoreSummary,
  getSessionSummaries,
  estimateSummaryTokenSavings,
  SUMMARY_INTERVAL
};
