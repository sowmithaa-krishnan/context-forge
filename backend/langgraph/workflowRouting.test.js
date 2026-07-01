const test = require('node:test');
const assert = require('node:assert/strict');
const { routerNode } = require('./nodes/routerNode');
const { routeAfterRetrieval } = require('./workflow');

const workflowModulePath = require.resolve('./workflow');

test('routerNode maps greeting intent to the general workflow', async () => {
  const result = await routerNode({
    message: 'hello there',
    rewrittenQuery: 'hello there',
    classification: {
      intent: 'GREETING',
      confidence: 0.95,
      reason: 'Greeting detected.'
    }
  });

  assert.equal(result.selectedWorkflow, 'general');
  assert.equal(result.selectedRoute, 'general');
});

test('routerNode maps programming intent to the programming workflow', async () => {
  const result = await routerNode({
    message: 'write a python bubble sort',
    rewrittenQuery: 'write a python bubble sort',
    classification: {
      intent: 'PROGRAMMING',
      confidence: 0.95,
      reason: 'Programming request detected.'
    }
  });

  assert.equal(result.selectedWorkflow, 'programming');
});

test('routeAfterRetrieval falls back to contextBuilder when no document chunks are available', () => {
  const result = routeAfterRetrieval({
    selectedWorkflow: 'document',
    intent: 'DOCUMENT_QUESTION',
    finalChunks: []
  });

  assert.equal(result, 'contextBuilder');
});

test('strict document mode avoids no-docs short-circuit', () => {
  const { routeAfterRetrieval } = require('./workflow');
  const result = routeAfterRetrieval({
    selectedWorkflow: 'document',
    intent: 'DOCUMENT_QUESTION',
    finalChunks: []
  });

  assert.equal(result, 'contextBuilder');
});
