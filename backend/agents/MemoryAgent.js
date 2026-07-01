/**
 * MEMORY AGENT
 * 
 * Responsible for:
 * - Session History
 * - Memory Retrieval
 * - User Context
 */
const { BaseAgent } = require('./BaseAgent');
const { queryRewriteNode } = require('../langgraph/nodes/queryRewriteNode');

class MemoryAgent extends BaseAgent {
  constructor() {
    super('Memory Agent', 'Context Specialist');
  }

  async run(state) {
    // Step 1: Rewrite Query (Contextualization)
    const rewriteUpdates = await queryRewriteNode(state);

    return {
      ...rewriteUpdates,
      tracking: {
        rewritten: !!rewriteUpdates.rewrittenQuery,
        historyLength: (rewriteUpdates.recentHistory || []).length
      }
    };
  }
}

module.exports = { MemoryAgent };
