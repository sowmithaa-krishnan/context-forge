/**
 * Reranker latency benchmark — compares cross-encoder vs keyword fallback.
 * Set RERANKER_ENABLED=false for keyword-only baseline.
 */
process.env.RERANKER_ENABLED = process.env.RERANKER_ENABLED ?? 'false';

const { crossEncoderRerank, keywordRerank } = require('../backend/retrieval/crossEncoderReranker');

function makeCandidates(n) {
  return Array.from({ length: n }, (_, i) => ({
    content: i % 3 === 0
      ? 'Hybrid retrieval combines vector search with BM25 keyword matching for improved recall.'
      : `Unrelated document chunk number ${i} about general topics.`,
    fileName: `doc-${Math.floor(i / 10)}.pdf`,
    chunkIndex: i,
    similarityScore: 1 - i * 0.01
  }));
}

async function run() {
  const query = 'Explain hybrid retrieval performance';
  const candidates = makeCandidates(50);

  console.log('\n=== Keyword Rerank Baseline ===');
  console.time('keyword');
  const kw = keywordRerank(query, candidates, 5);
  console.timeEnd('keyword');
  console.log('Top:', kw.map(r => ({ score: r.rerankScore.toFixed(3), chunk: r.chunkIndex })));

  console.log('\n=== Cross-Encoder Rerank ===');
  const { results, metrics } = await crossEncoderRerank(query, candidates, 5);
  console.log('Metrics:', metrics);
  console.log('Top:', results.map(r => ({ score: r.rerankScore?.toFixed?.(3), chunk: r.chunkIndex, method: r.rerankMethod })));
}

run().catch(err => {
  console.error(err);
  process.exit(1);
});
