/**
 * Re-ranks retrieved chunks based on keyword overlap with the query.
 * Selects the top 3 most relevant chunks.
 */
async function rerank(groq, query, chunks) {
  if (!chunks || chunks.length === 0) return [];
  
  // Clean and tokenize query
  const queryKeywords = query.toLowerCase().split(/\W+/).filter(word => word.length > 3);
  
  const scoredChunks = chunks.map(chunk => {
    const content = typeof chunk === 'string' ? chunk : (chunk.content || '');
    const lowerContent = content.toLowerCase();
    
    let score = 0;
    queryKeywords.forEach(keyword => {
      // Basic overlap: count occurrences
      const matches = lowerContent.split(keyword).length - 1;
      score += matches;
    });

    return { 
      content: content, 
      score: score 
    };
  });

  // Sort by score descending and take Top 3
  const ranked = scoredChunks
    .sort((a, b) => b.score - a.score)
    .map(item => item.content)
    .slice(0, 3);

  console.log(`🎯 RE-RANKING: Selected top 3 candidate chunks from ${chunks.length} initial matches`);
  return ranked;
}

module.exports = { rerank };

