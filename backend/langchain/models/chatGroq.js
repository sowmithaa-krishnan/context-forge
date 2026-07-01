const { ChatGroq } = require("@langchain/groq");

function getChatGroqModel(options = {}) {
  // Use model settings from current project variables:
  // process.env.GROQ_API_KEY is used automatically by ChatGroq if not passed,
  // but explicitly setting it provides fallback assurance.
  return new ChatGroq({
    apiKey: process.env.GROQ_API_KEY,
    model: options.modelName || options.model || "llama-3.3-70b-versatile",
    temperature: options.temperature !== undefined ? options.temperature : 0.7,
    maxTokens: options.maxTokens,
    ...options
  });
}

module.exports = { getChatGroqModel };
