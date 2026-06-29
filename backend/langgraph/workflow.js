const { StateGraph, START, END, MemorySaver } = require('@langchain/langgraph');
const { GraphState } = require('./state');

const { orchestratorNode } = require('./nodes/agentNodes');
const { routerAgentNode, routeDecision } = require('./nodes/routerNode');
const { generalAgentNode } = require('./nodes/generalAgentNode');
const { searchAgentNode } = require('./nodes/searchAgentNode');
const { programmingAgentNode } = require('./nodes/programmingAgentNode');
const { documentAgentNode } = require('./nodes/documentAgentNode');
const { memoryWorkflowAgentNode } = require('./nodes/memoryWorkflowAgentNode');
const { reasoningAgentNode } = require('./nodes/reasoningAgentNode');
const { mathAgentNode } = require('./nodes/mathAgentNode');
const { rerankerNode } = require('./nodes/rerankerNode');
const { compressionNode } = require('./nodes/compressionNode');
const { promptBuilderNode } = require('./nodes/promptBuilderNode');
const { responseGeneratorNode } = require('./nodes/responseGeneratorNode');
const { postProcessNode } = require('./nodes/postProcessNode');

const { getRetrievalGraph } = require('./subgraphs/retrievalGraph');
const { getVerificationGraph } = require('./subgraphs/verificationGraph');
const { getAttributionGraph } = require('./subgraphs/attributionGraph');

function routeAfterIntent(state) {
  return routeDecision(state);
}

function routeAfterRetrieval(state) {
  const shouldUseRetrieval = state.selectedWorkflow === 'document' ||
    state.intent === 'DOCUMENT_QUESTION' ||
    state.intent === 'DOCUMENT';
  const hasDocumentChunks = (state.documentResults || state.finalChunks || []).length > 0;
  if (!shouldUseRetrieval) return 'contextBuilder';
  if (!hasDocumentChunks) return 'contextBuilder';
  return 'reranker';
}

function routeAfterMemoryAgent(state) {
  if ((state.memoryResults || []).length > 0) return 'reranker';
  return 'contextBuilder';
}

let compiledGraph = null;

function getCompiledWorkflow() {
  if (compiledGraph) return compiledGraph;

  const checkpointer = new MemorySaver();

  const workflow = new StateGraph(GraphState)
    .addNode('orchestrator', orchestratorNode)
    .addNode('routerAgent', routerAgentNode)
    .addNode('generalAgent', generalAgentNode)
    .addNode('programmingAgent', programmingAgentNode)
    .addNode('documentAgent', documentAgentNode)
    .addNode('searchAgent', searchAgentNode)
    .addNode('memoryAgent', memoryWorkflowAgentNode)
    .addNode('reasoningAgent', reasoningAgentNode)
    .addNode('mathAgent', mathAgentNode)
    .addNode('contextBuilder', promptBuilderNode)
    .addNode('retrievalSubgraph', getRetrievalGraph())
    .addNode('reranker', rerankerNode)
    .addNode('compression', compressionNode)
    .addNode('responseGenerator', responseGeneratorNode)
    .addNode('verificationSubgraph', getVerificationGraph())
    .addNode('attributionSubgraph', getAttributionGraph())
    .addNode('postProcess', postProcessNode)

    .addEdge(START, 'orchestrator')
    .addEdge('orchestrator', 'routerAgent')
    .addConditionalEdges('routerAgent', routeAfterIntent, {
      general: 'generalAgent',
      programming: 'programmingAgent',
      document: 'documentAgent',
      search: 'searchAgent',
      memory: 'memoryAgent',
      reasoning: 'reasoningAgent',
      math: 'mathAgent'
    })
    .addEdge('generalAgent', 'contextBuilder')
    .addEdge('programmingAgent', 'contextBuilder')
    .addEdge('documentAgent', 'retrievalSubgraph')
    .addEdge('searchAgent', 'contextBuilder')
    .addConditionalEdges('memoryAgent', routeAfterMemoryAgent, {
      reranker: 'reranker',
      contextBuilder: 'contextBuilder'
    })
    .addEdge('reasoningAgent', 'contextBuilder')
    .addEdge('mathAgent', 'contextBuilder')
    .addConditionalEdges('retrievalSubgraph', routeAfterRetrieval, {
      contextBuilder: 'contextBuilder',
      reranker: 'reranker'
    })
    .addEdge('reranker', 'compression')
    .addEdge('compression', 'contextBuilder')
    .addEdge('contextBuilder', 'responseGenerator')
    .addEdge('responseGenerator', 'verificationSubgraph')
    .addEdge('verificationSubgraph', 'attributionSubgraph')
    .addEdge('attributionSubgraph', 'postProcess')
    .addEdge('postProcess', END);

  compiledGraph = workflow.compile({ checkpointer });
  console.log('✅ LangGraph multi-agent workflow compiled');
  return compiledGraph;
}

module.exports = { getCompiledWorkflow, routeAfterRetrieval, routeAfterMemoryAgent };
