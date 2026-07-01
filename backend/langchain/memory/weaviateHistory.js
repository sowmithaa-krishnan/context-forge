const { BaseListChatMessageHistory } = require("@langchain/core/chat_history");
const { HumanMessage, AIMessage } = require("@langchain/core/messages");
const historyManager = require("../../history/historyManager");
const { BufferMemory } = require("@langchain/classic/memory");

/**
 * WeaviateChatMessageHistory
 * Subclasses LangChain's BaseListChatMessageHistory to transparently
 * load and save chat history from the Weaviate Messages collection.
 * This guarantees 100% data compatibility with existing custom history systems.
 */
class WeaviateChatMessageHistory extends BaseListChatMessageHistory {
  static lc_name() { return "WeaviateChatMessageHistory"; }

  constructor(fields) {
    super(fields);
    this.client = fields.client;
    this.sessionId = fields.sessionId;
    this.userId = fields.userId || "default-user";
  }

  async getMessages() {
    const rawMsgs = await historyManager.getRecentMessages(this.client, this.sessionId, 10);
    return rawMsgs.map(msg => {
      if (msg.role === "user") {
        return new HumanMessage(msg.content);
      } else {
        return new AIMessage(msg.content);
      }
    });
  }

  async addMessage(message) {
    // Map LangChain message type back to role strings
    const role = message._getType() === "human" ? "user" : "assistant";
    await historyManager.storeMessage(this.client, this.sessionId, role, message.content, this.userId);
  }

  async clear() {
    // Clear is handled by session deletion in ContextForge
    console.log(`🧹 WeaviateChatMessageHistory clear requested for session ${this.sessionId}`);
  }
}

/**
 * Creates a standard ConversationBufferMemory instance
 * that resolves its state using WeaviateChatMessageHistory.
 */
function createWeaviateMemory(client, sessionId, userId) {
  const chatHistory = new WeaviateChatMessageHistory({ client, sessionId, userId });
  return new BufferMemory({
    chatHistory,
    returnMessages: true,
    inputKey: "question",
    outputKey: "text",
    memoryKey: "history"
  });
}

module.exports = {
  WeaviateChatMessageHistory,
  createWeaviateMemory
};
