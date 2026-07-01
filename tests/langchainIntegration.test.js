const path = require("path");
module.paths.push(path.join(__dirname, "../backend/node_modules"));

const assert = require("assert");
const { getChatGroqModel } = require("../backend/langchain/models/chatGroq");
const { ragPrompt } = require("../backend/langchain/promptTemplates/ragPrompt");
const { memoryExtractionPrompt } = require("../backend/langchain/promptTemplates/memoryPrompt");
const { evaluatorPrompt } = require("../backend/langchain/promptTemplates/evaluatorPrompt");
const { StringOutputParser, JsonOutputParser } = require("../backend/langchain/parsers");
const { createRagChain } = require("../backend/langchain/chains/ragChain");
const { createEvaluatorChain } = require("../backend/langchain/chains/evaluatorChain");
const { createMemoryChain } = require("../backend/langchain/chains/memoryChain");
const { CustomXenovaEmbeddings } = require("../backend/langchain/retrievers/weaviateRetriever");
const { WeaviateChatMessageHistory } = require("../backend/langchain/memory/weaviateHistory");
const { HumanMessage, AIMessage } = require("@langchain/core/messages");

async function testPromptTemplates() {
  console.log("\n🧪 TESTING: LangChain Prompt Templates");
  
  // Test RAG prompt formatting
  const formattedRag = await ragPrompt.format({
    systemPrompt: "You are a helpful assistant.",
    history: [
      new HumanMessage("Hello"),
      new AIMessage("Hi there!")
    ],
    question: "What is RAG?"
  });
  assert(formattedRag.includes("You are a helpful assistant."));
  assert(formattedRag.includes("Hello"));
  assert(formattedRag.includes("Hi there!"));
  assert(formattedRag.includes("What is RAG?"));
  console.log("✅ RAG Prompt Template formatted successfully.");

  // Test Memory prompt formatting
  const formattedMemory = await memoryExtractionPrompt.format({
    userMessage: "My name is Sowmithaa.",
    assistantMessage: "Nice to meet you, Sowmithaa!"
  });
  assert(formattedMemory.includes("My name is Sowmithaa."));
  assert(formattedMemory.includes("Nice to meet you, Sowmithaa!"));
  console.log("✅ Memory Prompt Template formatted successfully.");

  // Test Evaluator prompt formatting
  const formattedEvaluator = await evaluatorPrompt.format({
    query: "What is Weaviate?",
    context: "Weaviate is a vector database.",
    generatedAnswer: "Weaviate is a vector DB."
  });
  assert(formattedEvaluator.includes("What is Weaviate?"));
  assert(formattedEvaluator.includes("Weaviate is a vector database."));
  assert(formattedEvaluator.includes("Weaviate is a vector DB."));
  console.log("✅ Evaluator Prompt Template formatted successfully.");
}

async function testOutputParsers() {
  console.log("\n🧪 TESTING: LangChain Output Parsers");

  // String Output Parser
  const stringParser = new StringOutputParser();
  const parsedString = await stringParser.parse("Test response");
  assert.strictEqual(parsedString, "Test response");
  console.log("✅ StringOutputParser parsed successfully.");

  // Json Output Parser
  const jsonParser = new JsonOutputParser();
  const parsedJson = await jsonParser.parse('{"facts": ["fact 1"]}');
  assert.deepStrictEqual(parsedJson, { facts: ["fact 1"] });
  console.log("✅ JsonOutputParser parsed successfully.");
}

async function testXenovaEmbeddings() {
  console.log("\n🧪 TESTING: Custom Xenova Embeddings Wrapper");
  const embeddings = new CustomXenovaEmbeddings();
  const vector = await embeddings.embedQuery("Test query");
  assert(Array.isArray(vector));
  assert(vector.length > 0);
  console.log(`✅ CustomXenovaEmbeddings embedded query successfully (length: ${vector.length}).`);
}

async function testChatMessageHistory() {
  console.log("\n🧪 TESTING: WeaviateChatMessageHistory subclass");
  
  // Mock Weaviate client and hooks
  const mockClient = {};
  const mockSessionId = "session-123";
  const mockUserId = "user-123";

  // Mock global/local functions that WeaviateChatMessageHistory depends on
  const historyManager = require("../backend/history/historyManager");
  const originalGetRecentMessages = historyManager.getRecentMessages;
  const originalStoreMessage = historyManager.storeMessage;

  let savedMessage = null;
  historyManager.getRecentMessages = async () => {
    return [
      { role: "user", content: "Hi", timestamp: "2026-06-22T00:00:00Z" },
      { role: "assistant", content: "Hello", timestamp: "2026-06-22T00:00:01Z" }
    ];
  };

  historyManager.storeMessage = async (client, sessionId, role, content, userId) => {
    savedMessage = { role, content };
    return { role, content, timestamp: new Date().toISOString() };
  };

  try {
    const history = new WeaviateChatMessageHistory({
      client: mockClient,
      sessionId: mockSessionId,
      userId: mockUserId
    });

    const messages = await history.getMessages();
    assert.strictEqual(messages.length, 2);
    assert.strictEqual(messages[0]._getType(), "human");
    assert.strictEqual(messages[0].content, "Hi");
    assert.strictEqual(messages[1]._getType(), "ai");
    assert.strictEqual(messages[1].content, "Hello");
    console.log("✅ WeaviateChatMessageHistory loaded messages successfully.");

    await history.addMessage(new HumanMessage("New msg"));
    assert.deepStrictEqual(savedMessage, { role: "user", content: "New msg" });
    console.log("✅ WeaviateChatMessageHistory saved message successfully.");
  } finally {
    // Restore
    historyManager.getRecentMessages = originalGetRecentMessages;
    historyManager.storeMessage = originalStoreMessage;
  }
}

async function runAllTests() {
  try {
    await testPromptTemplates();
    await testOutputParsers();
    await testXenovaEmbeddings();
    await testChatMessageHistory();
    console.log("\n✅ ALL LANGCHAIN MIGRATION TESTS PASSED");
  } catch (err) {
    console.error("\n❌ TESTS FAILED:", err);
    process.exit(1);
  }
}

runAllTests();
