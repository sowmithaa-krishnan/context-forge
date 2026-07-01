const { RunnableSequence } = require("@langchain/core/runnables");
const { getChatGroqModel } = require("../models/chatGroq");
const { memoryExtractionPrompt } = require("../promptTemplates/memoryPrompt");
const { JsonOutputParser } = require("../parsers");

function createMemoryChain() {
  const model = getChatGroqModel({
    temperature: 0,
    modelName: "llama-3.3-70b-versatile"
  });
  return RunnableSequence.from([
    memoryExtractionPrompt,
    model,
    new JsonOutputParser()
  ]);
}

module.exports = { createMemoryChain };
