/**
 * RETRIEVAL AGENT
 * 
 * Responsible for:
 * - Hybrid Search
 * - Weaviate Search
 * - BM25 Search
 */
const { BaseAgent } = require('./BaseAgent');
const { parallelRetrievalNode } = require('../langgraph/nodes/parallelRetrievalNode');

class RetrievalAgent extends BaseAgent {
  constructor() {
    super('Retrieval Agent', 'Knowledge Extractor');
  }

  async run(state) {
    // Step 1: Execute Parallel Retrieval
    const retrievalUpdates = await parallelRetrievalNode(state);

    return {
      ...retrievalUpdates,
      tracking: {
        docCount: (retrievalUpdates.documentResults || []).length,
        memCount: (retrievalUpdates.memoryResults || []).length
      }
    };
  }
}

module.exports = { RetrievalAgent };
