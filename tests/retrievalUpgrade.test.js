const assert = require('assert');
const { normalizeScores } = require('../backend/retrieval/fusion/normalizeScores');
const { weightedFusion } = require('../backend/retrieval/fusion/weightedFusion');
const { rrfFusion } = require('../backend/retrieval/fusion/rrfFusion');
const { resolveRetrievalPlan } = require('../backend/services/decisionEngine');
const { aggregateRetrievalMetrics } = require('../backend/evaluation/metrics');

function testNormalizeScores() {
  const input = [{ score: 10 }, { score: 20 }, { score: 30 }];
  const norm = normalizeScores(input);
  assert.strictEqual(norm[0].score, 0);
  assert.strictEqual(norm[2].score, 1);
  console.log('✅ normalizeScores');
}

function testWeightedFusion() {
  const vector = [{ fileName: 'a', chunkIndex: 0, content: 'v', score: 0.9, source: 'vector' }];
  const bm25 = [{ fileName: 'a', chunkIndex: 0, content: 'v', score: 100, source: 'bm25' }];
  const fused = weightedFusion(vector, bm25, { vector: 0.7, bm25: 0.3 }, 1);
  assert.strictEqual(fused.length, 1);
  assert(fused[0].fusedScore > 0);
  console.log('✅ weightedFusion with normalization');
}

function testRRF() {
  const listA = [{ fileName: 'f', chunkIndex: 1, content: 'x', score: 1, source: 'vector' }];
  const listB = [{ fileName: 'f', chunkIndex: 1, content: 'x', score: 1, source: 'bm25' }];
  const fused = rrfFusion([listA, listB], { k: 60 }, 1);
  assert.strictEqual(fused.length, 1);
  console.log('✅ rrfFusion');
}

function testDecisionEnginePlan() {
  const plan = resolveRetrievalPlan(
    { intent: 'DOCUMENT_QUESTION', confidence: 0.9, forceMemoryRetrieval: false },
    'What is version v2.4.1 of the API?'
  );
  assert.strictEqual(plan.retrievalMode, 'bm25');
  console.log('✅ resolveRetrievalPlan keyword route');
}

function testEvalMetrics() {
  const results = [
    { matchFound: true, firstRelevantRank: 1, retrievedIds: ['a.pdf'], relevantIds: ['a.pdf'], expectedFile: 'a.pdf' },
    { matchFound: false, firstRelevantRank: 0, retrievedIds: ['b.pdf'], relevantIds: ['a.pdf'], expectedFile: 'a.pdf' }
  ];
  const m = aggregateRetrievalMetrics(results, 5);
  assert.strictEqual(m.totalQueries, 2);
  assert.strictEqual(m.hitRate, 0.5);
  console.log('✅ aggregateRetrievalMetrics');
}

testNormalizeScores();
testWeightedFusion();
testRRF();
testDecisionEnginePlan();
testEvalMetrics();
console.log('\n✅ All retrieval unit tests passed');
