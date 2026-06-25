/**
 * LangGraph workflow compile smoke test
 */
const { getCompiledWorkflow } = require('../backend/langgraph/workflow');

try {
  const graph = getCompiledWorkflow();
  if (!graph || typeof graph.invoke !== 'function') {
    throw new Error('Compiled graph missing invoke');
  }
  console.log('✅ LangGraph workflow compiled successfully');
} catch (err) {
  console.error('❌ LangGraph workflow test failed:', err.message);
  process.exit(1);
}
