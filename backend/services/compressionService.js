const TokenBudget = require('./tokenBudgetService');

/**
 * COMPRESSION SERVICE - PHASE 5: STRUCTURE-PRESERVING COMPRESSION
 *
 * CRITICAL FIX: Instead of flattening all chunks into a single string (which
 * destroys fileName / chunkIndex metadata), we now compress each document's
 * content independently and return the same structured array shape so that
 * the prompt builder can still label every document correctly.
 *
 * Strategy (per document):
 *  1. Split content into sentences.
 *  2. Score every sentence against query keywords.
 *  3. Select highest-scoring sentences that fit the remaining token budget.
 *  4. Preserve original sentence order.
 */
async function compressContext(chunks, query = "", tokenBudget = null) {
  if (!chunks || chunks.length === 0) {
    return { compressed: "", compressedDocs: [], metrics: {} };
  }

  console.log(`📉 COMPRESSION: Triggered for ${chunks.length} chunks`);

  const maxTokens = tokenBudget ? tokenBudget.getRemaining() : 2000;
  const perDocBudget = Math.floor(maxTokens / chunks.length) || 200;

  const queryKeywords = query.toLowerCase().split(/\W+/).filter(word => word.length > 3);

  let totalOriginalTokens = 0;
  let totalCompressedTokens = 0;

  // Compress each document independently — structure is PRESERVED
  const compressedDocs = chunks.map(chunk => {
    const rawContent = typeof chunk === 'string' ? chunk : (chunk.content || '');
    const originalTokens = TokenBudget.estimateTokens(rawContent);
    totalOriginalTokens += originalTokens;

    // Fast path: already small enough
    if (originalTokens <= perDocBudget) {
      totalCompressedTokens += originalTokens;
      return typeof chunk === 'string'
        ? { content: rawContent, fileName: 'Compressed', chunkIndex: 0 }
        : { ...chunk, content: rawContent };
    }

    // Sentence-level extraction
    const sentences = rawContent.match(/[^.!?]+[.!?]+/g) || [rawContent];
    const scoredSentences = sentences.map((text, index) => {
      const trimmed = text.trim();
      const lowerText = trimmed.toLowerCase();
      let score = 0;
      queryKeywords.forEach(kw => { if (lowerText.includes(kw)) score += 1; });
      if (index === 0) score += 0.5; // Boost leading sentence
      return { text: trimmed, score, originalOrder: index };
    });

    const sortedByScore = [...scoredSentences].sort((a, b) => b.score - a.score);
    let currentTokens = 0;
    const selectedSentences = [];
    for (const s of sortedByScore) {
      const tokens = TokenBudget.estimateTokens(s.text);
      if (currentTokens + tokens <= perDocBudget) {
        selectedSentences.push(s);
        currentTokens += tokens;
      }
    }

    const compressedContent = selectedSentences
      .sort((a, b) => a.originalOrder - b.originalOrder)
      .map(s => s.text)
      .join(' ');

    totalCompressedTokens += TokenBudget.estimateTokens(compressedContent);

    // Return same structure — fileName and chunkIndex are preserved
    if (typeof chunk === 'string') {
      return { content: compressedContent, fileName: 'Compressed', chunkIndex: 0 };
    }
    return { ...chunk, content: compressedContent };
  });

  const compressionRatio = totalOriginalTokens > 0
    ? (totalCompressedTokens / totalOriginalTokens).toFixed(2)
    : 1;

  const metrics = {
    originalTokens: totalOriginalTokens,
    compressedTokens: totalCompressedTokens,
    compressionRatio,
    docsCount: compressedDocs.length
  };

  console.log(`📉 COMPRESSION RATIO: ${compressionRatio} (${totalOriginalTokens} → ${totalCompressedTokens} tokens)`);
  console.log(`   Preserved ${compressedDocs.length} structured documents`);

  // Keep backward-compat: also expose a flat 'compressed' string
  const compressed = compressedDocs.map(d => d.content).join('\n\n');

  return { compressed, compressedDocs, metrics };
}

module.exports = { compressContext };


