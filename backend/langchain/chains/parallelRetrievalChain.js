const { RunnableParallel, RunnableLambda } = require('@langchain/core/runnables');
const { retrieveMemories } = require('../../memory/memoryRetriever');
const { generateEmbedding } = require('../../embedding');
const COLLECTIONS = require('../../config/collections');
const { Filters } = require('weaviate-client');

/**
 * Feature 2: RunnableParallel Retrieval
 * Runs Memory Retrieval and Document Retrieval concurrently using LangChain
 * RunnableParallel. Each branch is timed independently so the dashboard
 * can display individual latencies AND show the total parallel wall-clock time.
 */
async function runParallelRetrieval({
  client,
  userId,
  sessionId,
  query,
  memoryEnabled = false,
  documentEnabled = false,
  retrieveDocuments,
  retrievalOptions = {}
}) {
  const parallelStart = Date.now();

  // ---------- BRANCH A: Memory Retrieval ----------
  const memoryBranchFn = async (q) => {
    if (!memoryEnabled) return { memories: [], pastMessages: [], ms: 0 };
    const branchStart = Date.now();

    // Semantic memories
    const semanticMemories = await retrieveMemories(client, userId, q, 8);

    // Cross-chat past messages
    let pastMessages = [];
    try {
      let queryVector = await generateEmbedding(q);
      if (queryVector instanceof Float32Array) queryVector = Array.from(queryVector);

      const messagesCol = client.collections.get(COLLECTIONS.MESSAGES);
      const msgResults = await messagesCol.query.hybrid(q, {
        vector: queryVector,
        alpha: 0.5,
        limit: 8,
        filters: Filters.and(
          messagesCol.filter.byProperty('userId').equal(userId),
          messagesCol.filter.byProperty('sessionId').notEqual(sessionId)
        ),
        returnMetadata: ['score']
      });

      pastMessages = msgResults.objects.map(obj => ({
        uuid: obj.uuid,
        content: obj.properties.content,
        role: obj.properties.role,
        timestamp: obj.properties.timestamp,
        sessionId: obj.properties.sessionId,
        similarityScore: obj.metadata?.score ?? 0
      }));
    } catch (err) {
      console.error('⚠️ Parallel: Past messages cross-chat search failed:', err.message);
    }

    return { memories: semanticMemories, pastMessages, ms: Date.now() - branchStart };
  };

  // ---------- BRANCH B: Document Retrieval ----------
  const documentBranchFn = async (q) => {
    if (!documentEnabled) return { documents: [], ms: 0 };
    const branchStart = Date.now();

    const rawResults = await retrieveDocuments(client, sessionId, q, retrievalOptions);
    const results = rawResults.results ?? rawResults;
    const documents = results.map(doc => ({
      content: doc.content,
      fileName: doc.metadata?.fileName ?? doc.fileName,
      chunkIndex: doc.metadata?.chunkIndex ?? doc.chunkIndex,
      sessionId: doc.metadata?.sessionId ?? doc.sessionId,
      similarityScore: doc.metadata?.similarityScore ?? doc.similarityScore,
      sources: doc.sources,
      retrieval_method: doc.retrieval_method
    }));

    return { documents, ms: Date.now() - branchStart, retrievalMetrics: rawResults.metrics };
  };

  // Run both branches in parallel
  const parallelChain = RunnableParallel.from({
    memoryBranch: RunnableLambda.from(memoryBranchFn),
    documentBranch: RunnableLambda.from(documentBranchFn)
  });

  const results = await parallelChain.invoke(query);
  const parallelMs = Date.now() - parallelStart;

  const memoryBranch = results.memoryBranch;
  const documentBranch = results.documentBranch;

  // Estimated sequential time = sum of both branch times
  const estimatedSequentialMs = memoryBranch.ms + documentBranch.ms;
  const latencyReductionMs = Math.max(0, estimatedSequentialMs - parallelMs);
  const latencyReductionPct = estimatedSequentialMs > 0
    ? Math.round((latencyReductionMs / estimatedSequentialMs) * 100)
    : 0;

  console.log(`⚡ PARALLEL RETRIEVAL: ${parallelMs}ms total (mem: ${memoryBranch.ms}ms, docs: ${documentBranch.ms}ms) | saved ~${latencyReductionMs}ms`);

  return {
    memoryResults: memoryBranch.memories || [],
    pastMessages: memoryBranch.pastMessages || [],
    memoryMs: memoryBranch.ms,
    documentResults: documentBranch.documents || [],
    documentMs: documentBranch.ms,
    documentRetrievalMetrics: documentBranch.retrievalMetrics,
    parallelMs,
    estimatedSequentialMs,
    latencyReductionMs,
    latencyReductionPct,
    parallelEnabled: true
  };
}

module.exports = { runParallelRetrieval };
