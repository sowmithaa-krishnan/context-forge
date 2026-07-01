const { RunnableSequence } = require('@langchain/core/runnables');
const { getChatGroqModel } = require('../models/chatGroq');
const { queryAnalysisPrompt } = require('../promptTemplates/queryAnalysisPrompt');
const { JsonOutputParser } = require('@langchain/core/output_parsers');

/**
 * QUERY ANALYSIS CHAIN
 *
 * LangChain RunnableSequence that analyzes the complexity, type,
 * and requirements of a user query to inform retrieval strategy.
 *
 * Pipeline: queryAnalysisPrompt → ChatGroq → JsonOutputParser
 *
 * Input:  { question: string }
 * Output: { complexity, queryType, expectedSources, keyEntities, reasoning }
 */
function createQueryAnalysisChain(options = {}) {
  const model = getChatGroqModel({
    temperature: 0,
    modelName: options.modelName || 'llama-3.3-70b-versatile'
  });

  return RunnableSequence.from([
    queryAnalysisPrompt,
    model,
    new JsonOutputParser()
  ]);
}

module.exports = { createQueryAnalysisChain };
