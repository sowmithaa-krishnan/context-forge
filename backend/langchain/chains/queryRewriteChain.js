const { RunnableSequence } = require('@langchain/core/runnables');
const { getChatGroqModel } = require('../models/chatGroq');
const { queryRewritePrompt } = require('../promptTemplates/queryRewritePrompt');
const { StringOutputParser } = require('@langchain/core/output_parsers');

/**
 * QUERY REWRITE CHAIN
 *
 * LangChain RunnableSequence that rewrites a user's query into a standalone
 * version incorporating conversation context.
 *
 * Pipeline: queryRewritePrompt → ChatGroq → StringOutputParser
 *
 * Input:  { question: string, history: BaseMessage[] }
 * Output: string (rewritten query)
 */
function createQueryRewriteChain(options = {}) {
  const model = getChatGroqModel({
    temperature: 0,
    modelName: options.modelName || 'llama-3.3-70b-versatile'
  });

  return RunnableSequence.from([
    queryRewritePrompt,
    model,
    new StringOutputParser()
  ]);
}

module.exports = { createQueryRewriteChain };
