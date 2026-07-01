const { ChatPromptTemplate, MessagesPlaceholder } = require("@langchain/core/prompts");

const ragPrompt = ChatPromptTemplate.fromMessages([
  ["system", "{systemPrompt}"],
  new MessagesPlaceholder("history"),
  ["human", "{question}"]
]);

module.exports = {
  ragPrompt
};
