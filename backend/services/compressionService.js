/**
 * Compresses context by extracting only relevant sentences.
 * Heuristic: Keep sentences that contain query keywords or are at the start of a chunk.
 */
async function compressContext(groq, chunks, query = "") {
  if (!chunks || chunks.length === 0) return "";

  const allText = chunks.join(" ");
  // Simple sentence splitter
  const sentences = allText.match(/[^.!?]+[.!?]+/g) || [allText];
  
  const queryKeywords = query.toLowerCase().split(/\W+/).filter(word => word.length > 3);
  
  const compressedSentences = sentences
    .map(s => s.trim())
    .filter((sentence, index) => {
      // Keep first 2 sentences regardless
      if (index < 2) return true;
      
      // Keep sentences that have keyword matches
      const lowerSentence = sentence.toLowerCase();
      return queryKeywords.some(keyword => lowerSentence.includes(keyword));
    })
    .slice(0, 10); // Limit total sentences

  const compressed = compressedSentences.join(" ");
  console.log(`📉 COMPRESSION: Reduced context from ${allText.length} to ${compressed.length} characters`);
  return compressed;
}

module.exports = { compressContext };

