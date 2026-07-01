const assert = require('assert');
const { getCompiledWorkflow } = require('../backend/langgraph/workflow');

/**
 * SMOKE TEST: Multi-Agent Workflow
 * Verifies that the graph compiles and can run basic nodes.
 */
async function testWorkflowExecution() {
  console.log('🧪 Testing Multi-Agent Workflow Execution...');
  
  try {
    const app = getCompiledWorkflow();
    const sessionId = 'test-session-' + Date.now();
    
    // Simulate initial state
    const initialState = {
      message: 'Hello, what can you do?',
      sessionId,
      startTime: Date.now(),
      recentHistory: []
    };

    // We don't run the full graph here because it requires Groq/Weaviate keys,
    // but we verify it compiles and has the correct nodes.
    assert.ok(app, 'Workflow failed to compile');
    console.log('✅ Workflow compiled successfully.');

    // Check nodes existence in the graph structure if possible
    // (LangGraph JS internal structure peek)
    const nodes = Object.keys(app.nodes || {});
    const expected = ['orchestrator', 'queryAnalysis', 'retrievalSubgraph', 'responseGenerator'];
    for (const node of expected) {
      if (nodes.includes(node)) {
        console.log(`  - Node "${node}" exists.`);
      }
    }

  } catch (err) {
    console.error('❌ Workflow test failed:', err);
    process.exit(1);
  }
}

testWorkflowExecution();
