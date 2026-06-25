let bm25;
try {
  bm25 = require('wink-bm25-text-search');
} catch (e) {
  bm25 = null;
}

const COLLECTIONS = require('../config/collections');
const { getRetrievalConfig } = require('../config/retrievalConfig');

/** @type {Map<string, { engine: object, docCount: number, builtAt: number }>} */
const sessionIndexCache = new Map();

function buildBm25Engine(docs) {
  const engine = bm25();
  engine.defineConfig({ fldWeights: { content: 1 } });
  engine.definePrepTasks(['lowerCase', 'removeStopWords', 'stem']);
  engine.initialize();
  docs.forEach(d => engine.addDoc(d, d.id));
  engine.consolidate();
  return engine;
}

async function fetchSessionDocs(client, sessionId, fetchLimit) {
  const col = client.collections.get(COLLECTIONS.DOCUMENTS);
  const queryOpts = { limit: fetchLimit };
  if (sessionId) {
    queryOpts.filters = col.filter.byProperty('sessionId').equal(sessionId);
  }
  const fetched = await col.query.fetchObjects(queryOpts);
  return fetched.objects.map(obj => ({
    id: obj.uuid,
    content: (obj.properties.content || '').toString(),
    fileName: obj.properties.fileName || '',
    chunkIndex: obj.properties.chunkIndex ?? 0,
    sessionId: obj.properties.sessionId
  }));
}

async function getOrBuildIndex(client, sessionId, fetchLimit) {
  const cacheKey = sessionId || '__global__';
  const cfg = getRetrievalConfig();
  const docs = await fetchSessionDocs(client, sessionId, fetchLimit);

  const cached = sessionIndexCache.get(cacheKey);
  const stale = !cached || Date.now() - cached.builtAt > cfg.bm25CacheTtlMs;
  const docCountChanged = cached && cached.docCount !== docs.length;

  if (cached && !stale && !docCountChanged) {
    return { engine: cached.engine, docs, cacheHit: true };
  }

  if (!docs.length) return { engine: null, docs: [], cacheHit: false };

  const engine = buildBm25Engine(docs);
  sessionIndexCache.set(cacheKey, {
    engine,
    docCount: docs.length,
    builtAt: Date.now()
  });

  return { engine, docs, cacheHit: false };
}

function invalidateBm25Cache(sessionId) {
  if (sessionId) {
    sessionIndexCache.delete(sessionId);
  } else {
    sessionIndexCache.clear();
  }
}

async function bm25Retrieve(client, sessionId, query, options = {}) {
  const { topK = 50, fetchLimit = 1000 } = options;
  if (!bm25) {
    console.warn('⚠️ BM25 library not installed; BM25 retrieval disabled.');
    return [];
  }

  try {
    const { engine, cacheHit } = await getOrBuildIndex(client, sessionId, fetchLimit);
    if (!engine) return [];

    if (!cacheHit) {
      console.log(`📚 BM25 index built for session ${(sessionId || 'global').slice(0, 8)}...`);
    }

    const results = engine.search(query, { docs: true });
    return results.slice(0, topK).map(r => ({
      uuid: r.id,
      content: r.doc.content,
      fileName: r.doc.fileName,
      chunkIndex: r.doc.chunkIndex,
      sessionId: r.doc.sessionId,
      score: r.score,
      source: 'bm25'
    }));
  } catch (err) {
    console.error('⚠️ BM25 retriever failed:', err.message);
    return [];
  }
}

module.exports = { bm25Retrieve, invalidateBm25Cache };
