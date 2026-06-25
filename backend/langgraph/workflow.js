/**
 * LANGGRAPH WORKFLOW — compiled RAG pipeline graph
 */
const { StateGraph, START, END, MemorySaver } = require('@langchain/langgraph');
const { GraphState } = require('./state');

const { queryAnalysisNode } = require('./nodes/queryAnalysisNode');
const { queryRewriteNode } = require('./nodes/queryRewriteNode');
const { routerNode } = require('./nodes/routerNode');
const { parallelRetrievalNode } = require('./nodes/parallelRetrievalNode');
const { rerankerNode } = require('./nodes/rerankerNode');
const { compressionNode } = require('./nodes/compressionNode');
const { promptBuilderNode } = require('./nodes/promptBuilderNode');
const { responseGeneratorNode } = require('./nodes/responseGeneratorNode');
const { evaluatorNode } = require('./nodes/evaluatorNode');
const { memoryUpdateNode } = require('./nodes/memoryUpdateNode');
const { confidenceNode } = require('./nodes/confidenceNode');
const { explainabilityNode } = require('./nodes/explainabilityNode');
const { sourceAttributionNode } = require('./nodes/sourceAttributionNode');
const { postProcessNode } = require('./nodes/postProcessNode');

function afterAnalysis(state) {
  if (state.intent === 'WEB_RETRIEVAL') return 'web';
  return 'continue';
}

function afterRetrieval(state) {
  if (state.strictDocumentMode && !state.hasDocs) return 'no_docs';
  return 'continue';
}

let compiledGraph = null;

function buildWorkflow() {
  const checkpointer = new MemorySaver();

  const graph = new StateGraph(GraphState)
    .addNode('queryAnalysis', queryAnalysisNode)
    .addNode('queryRewrite', queryRewriteNode)
    .addNode('router', routerNode)
    .addNode('parallelRetrieval', parallelRetrievalNode)
    .addNode('reranker', rerankerNode)
    .addNode('compression', compressionNode)
    .addNode('promptBuilder', promptBuilderNode)
    .addNode('responseGenerator', responseGeneratorNode)
    .addNode('evaluator', evaluatorNode)
    .addNode('memoryUpdate', memoryUpdateNode)
    .addNode('confidence', confidenceNode)
    .addNode('buildExplainability', explainabilityNode)
    .addNode('buildSourceAttribution', sourceAttributionNode)
    .addNode('postProcess', postProcessNode)

    .addEdge(START, 'queryAnalysis')
    .addConditionalEdges('queryAnalysis', afterAnalysis, {
      web: END,
      continue: 'queryRewrite'
    })
    .addEdge('queryRewrite', 'router')
    .addEdge('router', 'parallelRetrieval')
    .addConditionalEdges('parallelRetrieval', afterRetrieval, {
      no_docs: END,
      continue: 'reranker'
    })
    .addEdge('reranker', 'compression')
    .addEdge('compression', 'promptBuilder')
    .addEdge('promptBuilder', 'responseGenerator')
    .addEdge('responseGenerator', 'evaluator')
    .addEdge('evaluator', 'memoryUpdate')
    .addEdge('memoryUpdate', 'confidence')
    .addEdge('confidence', 'buildExplainability')
    .addEdge('buildExplainability', 'buildSourceAttribution')
    .addEdge('buildSourceAttribution', 'postProcess')
    .addEdge('postProcess', END);

  return graph.compile({ checkpointer });
}

function getCompiledWorkflow() {
  if (!compiledGraph) {
    compiledGraph = buildWorkflow();
    console.log('✅ LangGraph RAG workflow compiled');
  }
  return compiledGraph;
}

module.exports = { buildWorkflow, getCompiledWorkflow };
