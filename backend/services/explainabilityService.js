/**
 * Feature 4: Retrieval Explainability
 * Annotates retrieved chunks and memories with human-readable explanations
 * about WHY each item was selected, enabling transparency during demos.
 */

/**
 * Determine retrieval method label from score and alpha value.
 * Weaviate hybrid search blends BM25 (keyword) and vector (semantic) signals.
 * High score from a vector-heavy query → "Vector Search"
 * Score from keyword match → "BM25 Keyword"
 */
function getRetrievalMethod(similarityScore, isBm25Hint = false) {
  if (isBm25Hint) return 'BM25 Keyword';
  if (similarityScore >= 0.75) return 'Vector Search';
  if (similarityScore >= 0.45) return 'Hybrid (Vec+BM25)';
  return 'BM25 Keyword';
}

/**
 * Generate a human-readable reason for why a document chunk was retrieved.
 */
function generateChunkReason(chunk, index) {
  const score = chunk.similarityScore || 0;
  const method = chunk.retrievalMethod || 'Hybrid';

  if (score >= 0.85) {
    return `Strong semantic alignment with query — top-${index + 1} match via ${method}.`;
  } else if (score >= 0.65) {
    return `Good contextual relevance detected via ${method}. Content relates to the query domain.`;
  } else if (score >= 0.45) {
    return `Partial match found via ${method}. Contains relevant keywords or concepts.`;
  } else {
    return `Weak signal match via ${method}. Included for context breadth.`;
  }
}

/**
 * Generate a human-readable reason for why a memory was retrieved.
 */
function generateMemoryReason(memory, index) {
  const score = memory.similarityScore || 0;
  const priority = memory.priorityScore || 0;
  const type = memory.type || 'memory';

  if (type === 'summary') {
    return `Conversation summary — compressed representation of past dialogue (priority: ${priority.toFixed(1)}).`;
  } else if (type === 'past_message') {
    return `Relevant past message from a previous session — semantic score: ${score.toFixed(2)}.`;
  } else if (priority >= 7) {
    return `High-priority long-term memory (score: ${priority.toFixed(1)}/10). Stored as important user fact.`;
  } else if (score >= 0.7) {
    return `Strong semantic match to current query (score: ${score.toFixed(2)}).`;
  } else {
    return `Contextually relevant memory retrieved (score: ${score.toFixed(2)}, priority: ${priority.toFixed(1)}).`;
  }
}

/**
 * Annotate document chunks with explainability metadata.
 * @param {Array} chunks - Retrieved document chunks
 * @returns {Array} Annotated chunk objects
 */
function annotateChunks(chunks) {
  return chunks.map((chunk, index) => {
    const score = chunk.similarityScore || 0;
    const retrievalMethod = getRetrievalMethod(score);

    return {
      ...chunk,
      chunk_id: `doc_${index}_${(chunk.fileName || 'unknown').replace(/[^a-z0-9]/gi, '_').slice(0, 20)}`,
      similarity_score: score,
      retrieval_source: retrievalMethod === 'BM25 Keyword' ? 'bm25' : 'vector',
      retrieval_method: retrievalMethod,
      reason: generateChunkReason({ ...chunk, retrievalMethod }, index)
    };
  });
}

/**
 * Annotate memory entries with explainability metadata.
 * @param {Array} memories - Retrieved memory objects
 * @returns {Array} Annotated memory objects
 */
function annotateMemories(memories) {
  return memories.map((memory, index) => {
    const isType = (t) => memory.type === t || (memory.content || '').startsWith('[CONVERSATION SUMMARY]');
    const actualType = isType('summary') ? 'summary' : (memory.type || 'memory');

    return {
      ...memory,
      chunk_id: `mem_${index}_${memory.uuid ? memory.uuid.slice(0, 8) : index}`,
      similarity_score: memory.similarityScore || 0,
      retrieval_source: 'memory',
      retrieval_method: actualType === 'summary' ? 'Summary Memory' : (actualType === 'past_message' ? 'Cross-Session Search' : 'Vector Memory'),
      reason: generateMemoryReason({ ...memory, type: actualType }, index)
    };
  });
}

/**
 * Build the final explainability payload for the frontend dashboard.
 */
function buildExplainabilityPayload(annotatedChunks, annotatedMemories) {
  return {
    chunks: annotatedChunks.map((c, i) => ({
      chunk_id: c.chunk_id || `chunk_${i}`,
      similarity_score: parseFloat((c.similarity_score || 0).toFixed(3)),
      retrieval_source: c.retrieval_source || 'vector',
      retrieval_method: c.retrieval_method || 'Hybrid',
      reason: c.reason || 'Retrieved by similarity search.',
      fileName: c.fileName || 'Unknown',
      chunkIndex: c.chunkIndex ?? i
    })),
    memories: annotatedMemories.map((m, i) => ({
      chunk_id: m.chunk_id || `mem_${i}`,
      similarity_score: parseFloat((m.similarity_score || 0).toFixed(3)),
      retrieval_source: m.retrieval_source || 'memory',
      retrieval_method: m.retrieval_method || 'Vector Memory',
      reason: m.reason || 'Retrieved by memory search.',
      type: m.type || 'memory'
    }))
  };
}

/**
 * Build a full pipeline trace for explainability.
 * Connects Query -> Rewrite -> Intent -> Chunks -> Reranked -> Prompt -> Response.
 */
function buildFullPipelineTrace(state) {
  return {
    query: state.message,
    rewritten: state.rewrittenQuery || state.message,
    intent: {
      label: state.intent,
      confidence: state.intentConfidence,
      reason: state.classification?.reason
    },
    retrieval: {
      strategy: state.selectedRoute,
      docCount: (state.documentResults || []).length,
      memCount: (state.memoryResults || []).length
    },
    analysis: {
      rerankedCount: (state.rerankedDocuments || []).length,
      compressionRatio: state.compressionRatio || 0
    },
    confidence: state.confidence || { level: 'Unknown', score: 0 },
    attribution: (state.sourceAttribution || []).slice(0, 5),
    timing: {
      total: state.agentExecutions?.reduce((s, e) => s + (e.durationMs || 0), 0) || 0,
      agents: state.agentExecutions?.map(e => ({ name: e.agent, ms: e.durationMs })) || []
    }
  };
}

module.exports = {
  annotateChunks,
  annotateMemories,
  buildExplainabilityPayload,
  buildFullPipelineTrace,
  getRetrievalMethod,
  generateChunkReason,
  generateMemoryReason
};
