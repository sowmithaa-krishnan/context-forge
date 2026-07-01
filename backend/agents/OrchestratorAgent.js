/**
 * ORCHESTRATOR AGENT
 *
 * Prepares session context (history + query rewrite) before Router Agent classifies workflow.
 */
const { BaseAgent } = require('./BaseAgent');
const { queryRewriteNode } = require('../langgraph/nodes/queryRewriteNode');

class OrchestratorAgent extends BaseAgent {
  constructor() {
    super('Orchestrator Agent', 'Supervisor');
  }

  async run(state) {
    const rewriteUpdates = await queryRewriteNode(state);

    return {
      ...rewriteUpdates,
      tracking: {
        rewritten: rewriteUpdates.rewrittenQuery !== state.message,
        historyLength: (rewriteUpdates.recentHistory || []).length
      }
    };
  }
}

module.exports = { OrchestratorAgent };
