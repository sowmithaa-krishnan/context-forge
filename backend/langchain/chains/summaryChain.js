const { RunnableSequence } = require('@langchain/core/runnables');
const { ChatPromptTemplate } = require('@langchain/core/prompts');
const { JsonOutputParser } = require('@langchain/core/output_parsers');
const { getChatGroqModel } = require('../models/chatGroq');

/**
 * Feature 3: Conversation Summary Memory
 * Summarizes the last N conversation messages into structured JSON
 * to enable scalable memory via compression.
 */
const summarySystemPrompt = `You are an expert conversation analyst. Your task is to distill a conversation into a concise, structured summary that captures the essential information.

Focus on:
- What the user is trying to accomplish (goals)
- Key topics discussed
- Important facts or decisions made
- Context that would help understand future messages

Return ONLY valid JSON in this exact format:
{{
  "summary": "2-3 sentence prose summary of the conversation",
  "key_topics": ["topic1", "topic2"],
  "user_goals": ["what the user wants to achieve"],
  "important_events": ["key decisions, facts, or milestones mentioned"]
}}`;

const summaryPrompt = ChatPromptTemplate.fromMessages([
  ['system', summarySystemPrompt],
  ['human', `Summarize the following conversation window (the most recent {messageCount} messages):

{conversationHistory}

Return the structured JSON summary now.`]
]);

function createSummaryChain() {
  const model = getChatGroqModel({
    temperature: 0,
    modelName: 'llama-3.3-70b-versatile'
  });

  return RunnableSequence.from([
    summaryPrompt,
    model,
    new JsonOutputParser()
  ]);
}

module.exports = { createSummaryChain };
