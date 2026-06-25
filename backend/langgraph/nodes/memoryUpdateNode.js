/**
 * NODE: Memory Update + Summary Memory
 */
const { createWeaviateMemory } = require('../../langchain/memory/weaviateHistory');
const { createMemoryChain } = require('../../langchain/chains/memoryChain');
const { filterByImportance } = require('../../memory/memoryImportance');
const { saveMemories } = require('../../memory/memoryStore');
const { updateSessionTitle } = require('../../services/sessionService');
const {
  shouldSummarize,
  generateAndStoreSummary,
  getSessionSummaries,
  estimateSummaryTokenSavings,
  SUMMARY_INTERVAL
} = require('../../services/conversationSummaryService');

async function memoryUpdateNode(state) {
  const {
    client, sessionId, userId, message, answer, recentHistory, emitEvent
  } = state;
  const start = Date.now();
  if (emitEvent) emitEvent('Memory Update', 'running', start);

  const chatHistory = createWeaviateMemory(client, sessionId, userId);
  await chatHistory.chatHistory.addUserMessage(message);
  await chatHistory.chatHistory.addAIMessage(answer || '');

  let rawFacts = [];
  try {
    const memoryChain = createMemoryChain();
    const result = await memoryChain.invoke({
      userMessage: message,
      assistantMessage: answer || ''
    });
    rawFacts = Array.isArray(result.facts) ? result.facts : [];
  } catch (err) {
    console.error('❌ Memory chain failed:', err.message);
  }

  const scoredFacts = filterByImportance(rawFacts);
  const saveResult = await saveMemories(client, userId, scoredFacts, sessionId);

  if (emitEvent) {
    emitEvent('Memory Update', 'completed', start, {
      extracted: rawFacts.length,
      saved: saveResult.saved,
      lcComponent: 'RunnableSequence | ChatGroq | JsonOutputParser'
    });
  }

  let summaryMemoryMeta = { triggered: false, summaryCount: 0 };
  const stage11Start = Date.now();
  try {
    const sessionSummaries = await getSessionSummaries(client, userId);
    const needsSummary = await shouldSummarize(client, sessionId);
    if (needsSummary) {
      if (emitEvent) emitEvent('Summary Memory', 'running', stage11Start);
      await generateAndStoreSummary(client, userId, sessionId);
      const updated = await getSessionSummaries(client, userId);
      summaryMemoryMeta = {
        triggered: true,
        summaryCount: updated.length,
        rawMessages: (recentHistory || []).length,
        ...estimateSummaryTokenSavings((recentHistory || []).length, updated),
        lcComponent: 'RunnableSequence | ChatGroq | JsonOutputParser'
      };
    } else {
      summaryMemoryMeta = {
        triggered: false,
        summaryCount: sessionSummaries.length,
        rawMessages: (recentHistory || []).length,
        ...estimateSummaryTokenSavings((recentHistory || []).length, sessionSummaries),
        nextSummaryIn: SUMMARY_INTERVAL - (((recentHistory || []).length) % SUMMARY_INTERVAL),
        lcComponent: 'RunnableSequence | ChatGroq | JsonOutputParser'
      };
    }
    if (emitEvent) emitEvent('Summary Memory', 'completed', stage11Start, summaryMemoryMeta);
  } catch (err) {
    console.error('❌ Summary memory failed:', err.message);
    if (emitEvent) emitEvent('Summary Memory', 'completed', stage11Start, { triggered: false, error: err.message });
  }

  if ((recentHistory || []).length === 0) {
    const title = message.slice(0, 30) + (message.length > 30 ? '...' : '');
    await updateSessionTitle(client, sessionId, title);
  }

  return { rawFacts, saveResult, summaryMemoryMeta };
}

module.exports = { memoryUpdateNode };
