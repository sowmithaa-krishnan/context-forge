const assert = require('assert');
const { classifyAgentIntent } = require('../backend/services/intentClassifierService');
const { routeDecision } = require('../backend/langgraph/nodes/routerNode');

async function runTests() {
  const general = await classifyAgentIntent(null, 'What is the capital of France?');
  assert.strictEqual(general.intent, 'GENERAL');
  assert.strictEqual(general.selectedWorkflow, 'general');

  const doc = await classifyAgentIntent(null, 'Summarize the uploaded document');
  assert.strictEqual(doc.intent, 'DOCUMENT');
  assert.strictEqual(doc.selectedWorkflow, 'document');

  const memory = await classifyAgentIntent(null, 'What did I say earlier?');
  assert.strictEqual(memory.intent, 'MEMORY');
  assert.strictEqual(memory.selectedWorkflow, 'memory');

  const generalRoute = routeDecision({ intent: 'GENERAL', selectedWorkflow: 'general' });
  assert.strictEqual(generalRoute, 'general');

  const docRoute = routeDecision({ intent: 'DOCUMENT', selectedWorkflow: 'document' });
  assert.strictEqual(docRoute, 'document');

  console.log('✅ intent classifier tests passed');
}

runTests().catch((err) => {
  console.error('❌ intent classifier tests failed:', err);
  process.exit(1);
});
