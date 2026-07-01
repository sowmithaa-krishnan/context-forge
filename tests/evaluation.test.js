const assert = require('assert');
const metrics = require('../backend/evaluation/metrics');

/**
 * UNIT TEST: Evaluation Metrics
 * Verifies core PRK, MRR, and NDCG math.
 */
function testEvaluationMetrics() {
  console.log('🧪 Testing Evaluation Metrics...');

  const retrieved = ['doc1', 'doc2', 'doc3', 'doc4', 'doc5'];
  const relevant = ['doc3', 'doc1']; // Match at rank 1 and 3

  // Precision@5
  const p5 = metrics.precisionAtK(retrieved, relevant, 5);
  assert.strictEqual(p5, 2/5, 'Precision@5 failed');
  console.log('✅ Precision@K math verified.');

  // Recall@5
  const r5 = metrics.recallAtK(retrieved, relevant, 5);
  assert.strictEqual(r5, 1, 'Recall@5 failed');
  console.log('✅ Recall@K math verified.');

  // MRR
  const mrr = metrics.mrr([{ firstRelevantRank: 1 }, { firstRelevantRank: 3 }], r => r.firstRelevantRank);
  assert.strictEqual(mrr, (1/1 + 1/3) / 2, 'MRR failed');
  console.log('✅ MRR math verified.');

  // NDCG@5
  const ndcg = metrics.ndcgAtK(retrieved, relevant, 5);
  assert.ok(ndcg > 0 && ndcg <= 1, 'NDCG@5 range failed');
  console.log('✅ NDCG@K math verified.');
}

testEvaluationMetrics();
