const { StateGraph, START, END, MemorySaver } = require('@langchain/langgraph');
const { GraphState } = require('./state');
const {
  intentRouter,
  memoryAgent,
  conversationAgent,
  documentRetrieval,
  vectorSearch,
  reranker,
  toolAgent,
  promptBuilder,
  llmGeneration,
  postProcessor,
  saveResponseNode,
  storeMemoryNode
} = require('./dynamicNodes');

function routeAfterIntent(state) {
  const intent = state.intent;
  
  if (intent === 'tool_call') return 'toolAgent';
  if (['document_qa', 'coding'].includes(intent) && state.hasDocs) return 'documentRetrieval';
  if (['memory', 'summarize'].includes(intent)) return 'memoryAgent';
  
  return 'conversationAgent'; // default standard loop
}

function routeAfterRetrieval(state) {
  return state.hasDocs ? 'vectorSearch' : 'conversationAgent';
}

function routeAfterVectorSearch(state) {
  return state.documentResults?.length > 0 ? 'reranker' : 'conversationAgent';
}

let compiledGraph = null;

function getCompiledWorkflow() {
  if (compiledGraph) return compiledGraph;

  const checkpointer = new MemorySaver();

  const workflow = new StateGraph(GraphState)
    .addNode('intentRouter', intentRouter)
    .addNode('memoryAgent', memoryAgent)
    .addNode('conversationAgent', conversationAgent)
    .addNode('documentRetrieval', documentRetrieval)
    .addNode('vectorSearch', vectorSearch)
    .addNode('reranker', reranker)
    .addNode('toolAgent', toolAgent)
    .addNode('promptBuilder', promptBuilder)
    .addNode('llmGeneration', llmGeneration)
    .addNode('postProcessor', postProcessor)
    .addNode('saveResponseNode', saveResponseNode)
    .addNode('storeMemoryNode', storeMemoryNode)

    .addEdge(START, 'intentRouter')
    
    // Dynamic Routing Branch
    .addConditionalEdges('intentRouter', routeAfterIntent, {
      toolAgent: 'toolAgent',
      documentRetrieval: 'documentRetrieval',
      memoryAgent: 'memoryAgent',
      conversationAgent: 'conversationAgent'
    })

    // Converge tools and memory back to conversation agent (which loads history before generating)
    .addEdge('toolAgent', 'conversationAgent')
    .addEdge('memoryAgent', 'conversationAgent')
    
    // Document retrieval branch
    .addConditionalEdges('documentRetrieval', routeAfterRetrieval, {
      vectorSearch: 'vectorSearch',
      conversationAgent: 'conversationAgent'
    })
    
    .addConditionalEdges('vectorSearch', routeAfterVectorSearch, {
      reranker: 'reranker',
      conversationAgent: 'conversationAgent'
    })
    
    .addEdge('reranker', 'conversationAgent')

    // After history is loaded, build prompt
    .addEdge('conversationAgent', 'promptBuilder')
    
    // Linear tail
    .addEdge('promptBuilder', 'llmGeneration')
    .addEdge('llmGeneration', 'postProcessor')
    .addEdge('postProcessor', 'saveResponseNode')
    .addEdge('saveResponseNode', 'storeMemoryNode')
    .addEdge('storeMemoryNode', END);

  compiledGraph = workflow.compile({ checkpointer });
  console.log('✅ Dynamic Conditional LangGraph Workflow compiled');
  return compiledGraph;
}

module.exports = { getCompiledWorkflow };
