/**
 * NODE: Query Analysis
 * Uses LangChain routerChain for intent classification (primary).
 * Falls back to existing decisionEngine.classifyIntent if chain fails.
 */
const { createRouterChain } = require('../../langchain/chains/routerChain');
const { classifyIntent, detectGlobalMemoryIntent, requiresMemoryRetrieval } = require('../../services/decisionEngine');

async function queryAnalysisNode(state) {
  const { message, groq, emitEvent, sessionId } = state;
  const start = Date.now();
  if (emitEvent) emitEvent('Intent Classification', 'running', start);

  let classification;
  let lcComponent = 'RunnableSequence | ChatGroq | JsonOutputParser';

  try {
    // Primary: LangChain routerChain
    const chain = createRouterChain();
    const recentContext = (state.recentHistory || [])
      .slice(-3)
      .map(m => `${m.role}: ${m.content}`)
      .join('\n');

    const result = await chain.invoke({
      question: message,
      recentContext: recentContext || 'No recent context.'
    });

    // Apply keyword overrides (same logic as decisionEngine)
    const hasMemoryKeywords = detectGlobalMemoryIntent(message);
    if (hasMemoryKeywords && result.intent !== 'MEMORY_QUESTION' && result.intent !== 'MIXED') {
      console.log(`🔄 INTENT OVERRIDE (LangChain): "${result.intent}" → "MEMORY_QUESTION"`);
      result.intent = 'MEMORY_QUESTION';
      result.confidence = 0.95;
      result.reason = 'Keyword override: cross-session memory trigger (' + (result.reason || '') + ')';
    }

    // Determine route mapping
    let selectedRoute = 'DIRECT_LLM';
    if (result.intent === 'GREETING') selectedRoute = 'DIRECT_LLM';
    else if (result.intent === 'SMALL_TALK') selectedRoute = 'DIRECT_LLM';
    else if (result.intent === 'MEMORY_QUESTION') selectedRoute = 'MEMORY_RETRIEVAL';
    else if (result.intent === 'DOCUMENT_QUESTION') selectedRoute = 'DOCUMENT_RETRIEVAL';
    else if (result.intent === 'MIXED') selectedRoute = 'MIXED_RETRIEVAL';

    const globalMemory = result.intent === 'MEMORY_QUESTION' || hasMemoryKeywords;
    const forceMemoryRetrieval = requiresMemoryRetrieval(result.intent, message, globalMemory);

    classification = {
      intent: result.intent,
      selectedRoute,
      confidence: result.confidence,
      reason: result.reason || 'Intent classified via LangChain routerChain.',
      reasoning: result.reason || 'Intent classified via LangChain routerChain.',
      globalMemory,
      forceMemoryRetrieval
    };

    console.log(`🎯 DECISION ENGINE (LangChain): Intent: ${classification.intent} | Route: ${classification.selectedRoute} (${Math.round(classification.confidence * 100)}%)`);

  } catch (err) {
    console.warn('⚠️ LangChain router failed, falling back to decisionEngine:', err.message);
    // Fallback: original decisionEngine
    classification = await classifyIntent(groq, message, state.recentHistory || []);
    lcComponent = 'Fallback: decisionEngine.classifyIntent';
  }

  const { intent, confidence: intentConfidence, selectedRoute } = classification;

  if (emitEvent) emitEvent('Intent Classification', 'completed', start, {
    intent, confidence: intentConfidence, selectedRoute,
    reason: classification.reason, lcComponent
  });

  return {
    intent,
    intentConfidence,
    selectedRoute,
    classification,
    strictDocumentMode: intent === 'DOCUMENT_QUESTION'
  };
}

module.exports = { queryAnalysisNode };
