/**
 * ANALYSIS AGENT
 * 
 * Responsible for:
 * - Document Analysis
 * - Evidence Selection
 * - Relevance Scoring
 */
const { BaseAgent } = require('./BaseAgent');
const { rerankerNode } = require('../langgraph/nodes/rerankerNode');
const { compressionNode } = require('../langgraph/nodes/compressionNode');

class AnalysisAgent extends BaseAgent {
  constructor() {
    super('Analysis Agent', 'Content Analyst');
  }

  async run(state) {
    // Step 1: Reranking
    const rerankUpdates = await rerankerNode(state);
    
    // Step 2: Compression
    const compressionUpdates = await compressionNode({ ...state, ...rerankUpdates });

    return {
      ...rerankUpdates,
      ...compressionUpdates,
      tracking: {
        rerankedCount: (rerankUpdates.rerankedDocuments || []).length,
        compressionRatio: compressionUpdates.compressionRatio
      }
    };
  }
}

module.exports = { AnalysisAgent };
