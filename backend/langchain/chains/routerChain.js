const { RunnableSequence } = require('@langchain/core/runnables');
const { getChatGroqModel } = require('../models/chatGroq');
const { routerPrompt } = require('../promptTemplates/routerPrompt');
const { JsonOutputParser } = require('@langchain/core/output_parsers');

/**
 * ROUTER CHAIN (Intent Classification)
 *
 * LangChain RunnableSequence that classifies a user query into one of
 * the defined intents: GREETING, SMALL_TALK, DOCUMENT_QUESTION,
 * MEMORY_QUESTION, or MIXED.
 *
 * Pipeline: routerPrompt → ChatGroq → JsonOutputParser
 *
 * Input:  { question: string, recentContext: string }
 * Output: { intent: string, confidence: number, reason: string }
 */
function createRouterChain(options = {}) {
  const model = getChatGroqModel({
    temperature: 0,
    modelName: options.modelName || 'llama-3.3-70b-versatile'
  });

  return RunnableSequence.from([
    routerPrompt,
    model,
    new JsonOutputParser()
  ]);
}

module.exports = { createRouterChain };
