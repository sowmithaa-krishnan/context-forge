/**
 * NODE: Prompt Builder
 * Wraps: promptBuilderService / buildConversationalSystemPrompt + tokenBudget
 */
const { buildConversationalSystemPrompt } = require('../../prompts/chatPrompt');
const TokenBudget = require('../../services/tokenBudgetService');
const { compressContext } = require('../../services/compressionService');

async function promptBuilderNode(state) {
  const {
    rerankedMemories, compressedDocs, intent, strictDocumentMode,
    recentHistory, rewrittenQuery, emitEvent
  } = state;
  const start = Date.now();
  if (emitEvent) emitEvent('Token Budgeting', 'running', start);

  const budget = new TokenBudget('groq', 8000);
  const tempSystemPrompt = buildConversationalSystemPrompt({
    memoryResults: rerankedMemories || [],
    documentResults: compressedDocs || [],
    intent,
    strictDocumentMode
  });

  const queryText = rewrittenQuery || state.message || state.query || '';
  const budgetResult = await budget.enforceBudget({
    systemPrompt: tempSystemPrompt,
    history: recentHistory || [],
    memories: rerankedMemories || [],
    documents: compressedDocs || [],
    queryText,
    intent,
    strictDocumentMode
  }, { compressContext });

  const finalMemories = budgetResult.selectedMemories;
  const finalChunks = budgetResult.selectedChunks;
  const finalHistory = budgetResult.adjustedHistory;

  if (emitEvent) emitEvent('Token Budgeting', 'completed', start, {
    remaining: budget.getRemaining(),
    limit: budget.modelLimit,
    usage: budgetResult.tokenUsage,
    overflowDetected: budgetResult.overflowDetected
  });

  if (emitEvent) emitEvent('Prompt Building', 'running', start);
  const systemPrompt = buildConversationalSystemPrompt({
    memoryResults: finalMemories,
    documentResults: finalChunks,
    intent,
    strictDocumentMode
  });
  if (emitEvent) emitEvent('Prompt Building', 'completed', start, {
    preview: systemPrompt.slice(0, 150) + '...',
    systemSize: TokenBudget.estimateTokens(systemPrompt)
  });

  return { systemPrompt, finalMemories, finalChunks, finalHistory, budgetResult };
}

module.exports = { promptBuilderNode };
