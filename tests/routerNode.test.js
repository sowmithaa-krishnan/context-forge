const assert = require('assert');
const { classifyAgentIntent } = require('../backend/services/intentClassifierService');
const { routerNode, routeDecision } = require('../backend/langgraph/nodes/routerNode');

async function runTests() {
  const general = await classifyAgentIntent(null, 'tell me about coffee');
  assert.strictEqual(general.intent, 'GENERAL');
  assert.strictEqual(general.selectedWorkflow, 'general');

  const res = await routerNode({ message: 'tell me about coffee', emitEvent: false });
  assert.strictEqual(res.selectedWorkflow, 'general');

  const doc = await classifyAgentIntent(null, 'Summarize the uploaded document');
  assert.strictEqual(doc.intent, 'DOCUMENT');
  assert.strictEqual(doc.selectedWorkflow, 'document');

  const docRes = await routerNode({ message: 'Summarize the uploaded document', emitEvent: false });
  assert.strictEqual(docRes.selectedWorkflow, 'document');

  const generalRoute = routeDecision({ intent: 'GENERAL', selectedWorkflow: 'general' });
  assert.strictEqual(generalRoute, 'general');

  console.log('✅ router routing tests passed');
}

runTests().catch((err) => {
  console.error('❌ router routing tests failed:', err);
  process.exit(1);
});
