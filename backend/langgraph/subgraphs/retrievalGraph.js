const { StateGraph, START, END } = require('@langchain/langgraph');
const { GraphState } = require('../state');
const { retrievalAgentNode, memoryAgentNode } = require('../nodes/agentNodes');
const { mergeRetrievalNode } = require('../nodes/mergeRetrievalNode');
const { parallelRetrievalNode } = require('../nodes/parallelRetrievalNode');

/**
 * RETRIEVAL SUBGRAPH
 * Coordinates Memory and Document retrieval.
 */
function getRetrievalGraph() {
  const workflow = new StateGraph(GraphState)
    .addNode('memoryNode', memoryAgentNode)
    .addNode('documentNode', retrievalAgentNode)
    // .addNode('parallelRetrieval', parallelRetrievalNode) // Kept for reference, currently split in orchestrator
    .addNode('mergeNode', mergeRetrievalNode)
    
    .addEdge(START, 'memoryNode')
    .addEdge('memoryNode', 'documentNode')
    .addEdge('documentNode', 'mergeNode')
    .addEdge('mergeNode', END);

  return workflow.compile();
}

module.exports = { getRetrievalGraph };
