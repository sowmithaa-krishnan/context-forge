/**
 * NODE: Merge Retrieval
 * Unifies results from Memory and Document retrieval subgraphs.
 * Deduplicates and prepares for Analysis/Reranking.
 */
async function mergeRetrievalNode(state) {
  const { memoryResults = [], documentResults = [] } = state;
  
  // Combine all retrieved items
  const combined = [...memoryResults, ...documentResults];
  
  // Basic deduplication by content or ID
  const seen = new Set();
  const finalChunks = combined.filter(item => {
    const key = item.uuid || item.content?.slice(0, 50);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  return { 
    finalChunks,
    hasResults: finalChunks.length > 0 
  };
}

module.exports = { mergeRetrievalNode };
