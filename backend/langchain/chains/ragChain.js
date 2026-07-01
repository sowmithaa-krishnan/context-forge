const { RunnableSequence } = require("@langchain/core/runnables");
const { getChatGroqModel } = require("../models/chatGroq");
const { ragPrompt } = require("../promptTemplates/ragPrompt");
const { StringOutputParser } = require("@langchain/core/output_parsers");

function createRagChain(options = {}) {
  const model = getChatGroqModel({
    temperature: options.temperature ?? 0.7,
    modelName: options.modelName || "llama-3.3-70b-versatile"
  });
  return RunnableSequence.from([
    ragPrompt,
    model,
    new StringOutputParser()
  ]);
}

module.exports = { createRagChain };
