/**
 * AGENT NODES
 * 
 * Bridging functions that connect specialized agents to the LangGraph workflow.
 */
const { OrchestratorAgent } = require('../../agents/OrchestratorAgent');
const { MemoryAgent } = require('../../agents/MemoryAgent');
const { RetrievalAgent } = require('../../agents/RetrievalAgent');
const { AnalysisAgent } = require('../../agents/AnalysisAgent');
const { EvaluationAgent } = require('../../agents/EvaluationAgent');
const { ResponseAgent } = require('../../agents/ResponseAgent');

// Instances
const orchestrator = new OrchestratorAgent();
const memoryAgent = new MemoryAgent();
const retrievalAgent = new RetrievalAgent();
const analysisAgent = new AnalysisAgent();
const evaluationAgent = new EvaluationAgent();
const responseAgent = new ResponseAgent();

async function orchestratorNode(state) {
  return await orchestrator.execute(state);
}

async function memoryAgentNode(state) {
  return await memoryAgent.execute(state);
}

async function retrievalAgentNode(state) {
  return await retrievalAgent.execute(state);
}

async function analysisAgentNode(state) {
  return await analysisAgent.execute(state);
}

async function evaluationAgentNode(state) {
  return await evaluationAgent.execute(state);
}

async function responseAgentNode(state) {
  return await responseAgent.execute(state);
}

const { queryAnalysisNode } = require('./queryAnalysisNode');
const { queryRewriteNode } = require('./queryRewriteNode');
const { rerankerNode } = require('./rerankerNode');
const { compressionNode } = require('./compressionNode');
const { promptBuilderNode } = require('./promptBuilderNode');
const { responseGeneratorNode } = require('./responseGeneratorNode');
const { postProcessNode } = require('./postProcessNode');
const { explainabilityNode } = require('./explainabilityNode');
const { memoryUpdateNode } = require('./memoryUpdateNode');
const { confidenceNode } = require('./confidenceNode');

// Subgraph wrapping nodes (if any)
const { mergeRetrievalNode } = require('./mergeRetrievalNode');

module.exports = {
  orchestratorNode,
  memoryAgentNode,
  retrievalAgentNode,
  analysisAgentNode,
  evaluationAgentNode,
  responseAgentNode,
  
  // Specific nodes
  queryAnalysisNode,
  queryRewriteNode,
  rerankerNode,
  compressionNode,
  promptBuilderNode,
  responseGeneratorNode,
  postProcessNode,
  explainabilityNode,
  memoryUpdateNode,
  confidenceNode,
  mergeRetrievalNode
};
