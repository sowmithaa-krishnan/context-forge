const { RunnableSequence } = require("@langchain/core/runnables");
const { getChatGroqModel } = require("../models/chatGroq");
const { evaluatorPrompt } = require("../promptTemplates/evaluatorPrompt");
const { JsonOutputParser } = require("@langchain/core/output_parsers");

function createEvaluatorChain() {
  const model = getChatGroqModel({
    temperature: 0.1,
    modelName: "llama-3.3-70b-versatile"
  });
  return RunnableSequence.from([
    evaluatorPrompt,
    model,
    new JsonOutputParser()
  ]);
}

module.exports = { createEvaluatorChain };
