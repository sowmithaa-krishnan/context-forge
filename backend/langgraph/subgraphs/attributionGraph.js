const { StateGraph, START, END } = require('@langchain/langgraph');
const { GraphState } = require('../state');
const { explainabilityNode } = require('../nodes/agentNodes');
const { confidenceNode } = require('../nodes/confidenceNode');
const { buildSourceAttribution } = require('../../services/sourceAttributionService');

// Wrap the attribution logic into a node
async function attributionNode(state) {
  const { finalChunks = [], sessionId } = state;
  const sourceAttribution = buildSourceAttribution(finalChunks, sessionId);
  return { sourceAttribution };
}

/**
 * ATTRIBUTION SUBGRAPH
 * Handles confidence scoring, explainability, and source mapping.
 */
function getAttributionGraph() {
  const workflow = new StateGraph(GraphState)
    .addNode('confidenceNode', confidenceNode)
    .addNode('explainabilityNode', explainabilityNode)
    .addNode('attributionNode', attributionNode)
    
    .addEdge(START, 'confidenceNode')
    .addEdge('confidenceNode', 'explainabilityNode')
    .addEdge('explainabilityNode', 'attributionNode')
    .addEdge('attributionNode', END);

  return workflow.compile();
}

module.exports = { getAttributionGraph };
