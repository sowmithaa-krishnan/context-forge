const { hybridRetrieve } = require('../backend/retrieval/hybridRetriever');

// Simple benchmark runner using a mock client and many documents
function makeMockClient(docs) {
  return {
    collections: {
      get: (name) => ({
        query: {
          nearVector: async (vector, opts) => {
            const objects = docs.slice(0, opts.limit).map((d, i) => ({
              uuid: d.uuid,
              properties: d,
              metadata: { score: d.score ?? (1.0 - i * 0.001) }
            }));
            return { objects };
          },
          fetchObjects: async ({ filters, limit }) => {
            const objects = docs.slice(0, limit).map(d => ({ uuid: d.uuid, properties: d, metadata: { score: d.score ?? 1 } }));
            return { objects };
          }
        },
        filter: { byProperty: () => ({ equal: () => ({}) }), notEqual: () => ({}) }
      })
    }
  };
}

async function run() {
  const docs = [];
  for (let i = 0; i < 500; i++) {
    docs.push({
      uuid: `doc-${i}`,
      content: i % 7 === 0 ? `retrieval performance tuning doc ${i}` : `other content ${i}`,
      fileName: `file-${Math.floor(i/50)}.txt`,
      chunkIndex: i,
      sessionId: 'session-bench',
      score: 1 - i * 0.001
    });
  }

  const client = makeMockClient(docs);

  console.time('hybrid');
  const results = await hybridRetrieve(client, 'session-bench', 'retrieval performance', { topK: 10 });
  console.timeEnd('hybrid');

  console.log('Top results:', results.slice(0, 10).map((r, idx) => ({ rank: idx+1, file: r.fileName, score: r.similarityScore })));
}

run().catch(err => console.error(err));
