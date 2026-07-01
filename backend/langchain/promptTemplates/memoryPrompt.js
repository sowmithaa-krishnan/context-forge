const { ChatPromptTemplate } = require("@langchain/core/prompts");

const memoryExtractionSystemPrompt = `You extract long-term memory facts from conversations.

Save ONLY durable information about the user:
- name
- preferences
- goals
- projects
- skills
- work
- education

IGNORE and do NOT save:
- greetings (hello, hi)
- thanks / bye
- temporary questions
- small talk
- assistant responses unless they confirm a user fact

Return ONLY valid JSON:
{{
  "facts": ["fact 1", "fact 2"]
}}

If nothing worth remembering, return: {{ "facts": [] }}`;

const memoryExtractionPrompt = ChatPromptTemplate.fromMessages([
  ["system", memoryExtractionSystemPrompt],
  ["human", `Extract long-term memory from this conversation exchange.

User:
{userMessage}

Assistant:
{assistantMessage}

Return JSON with a "facts" array. Each fact should be a short standalone sentence (e.g. "User name is Sowmithaa").`]
]);

module.exports = {
  memoryExtractionSystemPrompt,
  memoryExtractionPrompt
};
