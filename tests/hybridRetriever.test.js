const assert = require('assert');
const { hybridRetrieve } = require('../backend/retrieval/hybridRetriever');

// Mock Weaviate-like client
function makeMockClient(docs) {
  return {
    collections: {
      get: (name) => ({
        query: {
          nearVector: async (vector, opts) => {
            // naive scoring: return docs that include any token from vector[0]'s 'queryText'
            const objects = docs.slice(0, opts.limit).map((d, i) => ({
              uuid: d.uuid,
              properties: {
                content: d.content,
                fileName: d.fileName,
                chunkIndex: d.chunkIndex,
                sessionId: d.sessionId
              },
              metadata: { score: d.score ?? (1.0 - i * 0.01) }
            }));
            return { objects };
          },
          fetchObjects: async ({ filters, limit }) => {
            const objects = docs.slice(0, limit).map(d => ({
              uuid: d.uuid,
              properties: d,
              metadata: { score: d.score ?? 1 }
            }));
            return { objects };
          }
        },
        filter: {
          byProperty: (p) => ({
            equal: (v) => ({ /* mock filter object */ })
          }),
          notEqual: (v) => ({})
        }
      })
    }
  };
}

async function runTest() {
  const docs = [];
  for (let i = 0; i < 20; i++) {
    docs.push({
      uuid: `doc-${i}`,
      content: i % 5 === 0 ? 'database performance and retrieval' : 'general content ' + i,
      fileName: `file-${Math.floor(i/5)}.txt`,
      chunkIndex: i,
      sessionId: 'session-1',
      score: 1 - i * 0.01
    });
  }

  const client = makeMockClient(docs);

  const results = await hybridRetrieve(client, 'session-1', 'retrieval performance', { topK: 5 });

  console.log('Hybrid retrieval results:', results.map(r => ({ file: r.fileName, score: r.similarityScore })));

  assert(Array.isArray(results), 'results should be array');
  assert(results.length > 0, 'should return at least one result');
  assert(results[0].content, 'result should have content');

  console.log('✅ hybridRetriever.test.js passed');
}

runTest().catch(err => {
  console.error('❌ hybrid retriever test failed:', err);
  process.exit(1);
});
