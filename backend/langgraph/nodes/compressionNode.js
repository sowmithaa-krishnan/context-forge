/**
 * NODE: Context Compression
 * Wraps: compressionService.compressContext
 */
const { compressContext } = require('../../services/compressionService');
const TokenBudget = require('../../services/tokenBudgetService');

async function compressionNode(state) {
  const { rerankedDocuments, rewrittenQuery, retrievalPlan, emitEvent } = state;
  const start = Date.now();
  if (emitEvent) emitEvent('Compression', 'running', start);

  const docs = rerankedDocuments || [];
  let compressedDocs = docs;
  let compressionRatio = 0;
  const beforeTokens = docs.reduce((sum, d) => sum + TokenBudget.estimateTokens(d.content), 0);
  let afterTokens = beforeTokens;

  if (docs.length > 0 && retrievalPlan?.enableCompression) {
    try {
      const compResult = await compressContext(docs, rewrittenQuery);
      if (compResult.compressedDocs?.length > 0) {
        compressedDocs = compResult.compressedDocs;
        afterTokens = compressedDocs.reduce((sum, d) => sum + TokenBudget.estimateTokens(d.content), 0);
        compressionRatio = beforeTokens > 0
          ? Math.round(((beforeTokens - afterTokens) / beforeTokens) * 100)
          : 0;
      }
    } catch (err) {
      console.warn('⚠️ Compression failed, using original docs:', err.message);
    }
  }

  if (emitEvent) emitEvent('Compression', 'completed', start, { ratio: compressionRatio, beforeTokens, afterTokens });

  return { compressedDocs, compressionRatio };
}

module.exports = { compressionNode };
