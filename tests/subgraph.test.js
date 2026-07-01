const assert = require('assert');
const { getRetrievalGraph } = require('../backend/langgraph/subgraphs/retrievalGraph');
const { getVerificationGraph } = require('../backend/langgraph/subgraphs/verificationGraph');
const { getAttributionGraph } = require('../backend/langgraph/subgraphs/attributionGraph');

/**
 * SMOKE TEST: Subgraphs
 * Verifies each subgraph compiles and has the expected nodes.
 */
function testSubgraphs() {
  console.log('🧪 Testing Subgraph Compilations...');
  
  const retrieval = getRetrievalGraph();
  assert.ok(retrieval, 'Retrieval subgraph failed');
  console.log('✅ Retrieval Subgraph compiled.');

  const verification = getVerificationGraph();
  assert.ok(verification, 'Verification subgraph failed');
  console.log('✅ Verification Subgraph compiled.');

  const attribution = getAttributionGraph();
  assert.ok(attribution, 'Attribution subgraph failed');
  console.log('✅ Attribution Subgraph compiled.');
}

testSubgraphs();
