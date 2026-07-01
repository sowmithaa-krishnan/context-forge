const { Embeddings } = require("@langchain/core/embeddings");
const { BaseRetriever } = require("@langchain/core/retrievers");
const { WeaviateStore } = require("@langchain/weaviate");
const { Document } = require("@langchain/core/documents");
const { generateEmbedding } = require("../../embedding");
const { retrieveDocuments } = require("../../retrieval/documentRetriever");

/**
 * 1. Custom Xenova Local Embeddings
 * Bridges our local Xenova/transformers model (MiniLM-L6-v2)
 * with the standard LangChain Embeddings interface.
 */
class CustomXenovaEmbeddings extends Embeddings {
  constructor(fields = {}) {
    super(fields);
  }

  async embedDocuments(documents) {
    return Promise.all(documents.map(doc => generateEmbedding(doc)));
  }

  async embedQuery(query) {
    return generateEmbedding(query);
  }
}

/**
 * 2. Standard Weaviate Vector Store
 * Configures the LangChain WeaviateStore using our custom embeddings
 * and standard schema metadata properties.
 */
function getWeaviateVectorStore(client, indexName = "Documents") {
  const embeddings = new CustomXenovaEmbeddings();
  return new WeaviateStore(embeddings, {
    client,
    indexName,
    textKey: "content",
    metadataKeys: ["sessionId", "fileName", "chunkIndex", "uploadedAt"]
  });
}

/**
 * 3. ContextForgeRetriever
 * A custom LangChain Retriever that wraps ContextForge's internal 
 * retrieveDocuments execution, ensuring that we keep 100% of our
 * optimizations (embeddings cache, fallback tables, etc.) while mapping
 * directly to LangChain components.
 */
class ContextForgeRetriever extends BaseRetriever {
  static lc_name() { return "ContextForgeRetriever"; }

  constructor(fields) {
    super(fields);
    this.client = fields.client;
    this.sessionId = fields.sessionId;
    this.customRetrieveFn = fields.customRetrieveFn || retrieveDocuments;
  }

  async _getRelevantDocuments(query) {
    const results = await this.customRetrieveFn(this.client, this.sessionId, query);
    return results.map(r => new Document({
      pageContent: r.content,
      metadata: {
        fileName: r.fileName,
        chunkIndex: r.chunkIndex,
        sessionId: r.sessionId,
        similarityScore: r.similarityScore
      }
    }));
  }
}

module.exports = {
  CustomXenovaEmbeddings,
  getWeaviateVectorStore,
  ContextForgeRetriever
};
