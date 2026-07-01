const { StateGraph, START, END } = require('@langchain/langgraph');
const { GraphState } = require('../state');
const { evaluationAgentNode } = require('../nodes/agentNodes');
const { memoryUpdateNode } = require('../nodes/memoryUpdateNode');

/**
 * VERIFICATION SUBGRAPH
 * Validates responses and updates session memory.
 */
function getVerificationGraph() {
  const workflow = new StateGraph(GraphState)
    .addNode('evaluatorNode', evaluationAgentNode)
    .addNode('memoryUpdateNode', memoryUpdateNode)
    
    .addEdge(START, 'evaluatorNode')
    .addEdge('evaluatorNode', 'memoryUpdateNode')
    .addEdge('memoryUpdateNode', END);

  return workflow.compile();
}

module.exports = { getVerificationGraph };
