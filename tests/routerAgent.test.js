/**
 * Router Agent classification tests
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const {
  classifyWorkflowRules,
  detectApplicableWorkflows,
  resolveByPriority
} = require('../backend/services/routerAgentService');
const { routerNode } = require('../backend/langgraph/nodes/routerNode');

test('programming beats general for Python program request', () => {
  const r = classifyWorkflowRules('Write a simple Python program');
  assert.equal(r.workflow, 'programming');
  assert.ok(r.confidence >= 0.9);
});

test('Java array program is programming', () => {
  const r = classifyWorkflowRules('Write a Java array program');
  assert.equal(r.workflow, 'programming');
});

test('uploaded PDF is document when explicit', () => {
  const r = classifyWorkflowRules('Summarize the uploaded PDF', { hasDocuments: true });
  assert.equal(r.workflow, 'document');
});

test('memory reference routes to memory', () => {
  const r = classifyWorkflowRules('What did I tell you yesterday?');
  assert.equal(r.workflow, 'memory');
});

test('hello routes to general', () => {
  const r = classifyWorkflowRules('Hello');
  assert.equal(r.workflow, 'general');
});

test('priority: document beats programming when explicit file reference', () => {
  const applicable = detectApplicableWorkflows('Explain the uploaded PDF using Python code', { hasDocuments: true });
  assert.ok(applicable.has('document'));
  assert.equal(resolveByPriority(applicable), 'document');
});

test('priority: programming beats general for explain Java inheritance', () => {
  const r = classifyWorkflowRules('Explain Java inheritance');
  assert.equal(r.workflow, 'programming');
});

test('routerNode maps programming classification', async () => {
  const result = await routerNode({
    message: 'Fix this React component error',
    rewrittenQuery: 'Fix this React component error',
    hasDocs: false,
    retrievalPlan: { retrievalTopK: 10, rerankTopK: 5 }
  });
  assert.equal(result.selectedWorkflow, 'programming');
});

console.log('✅ routerAgent tests defined');
