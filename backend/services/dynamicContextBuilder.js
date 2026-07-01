/**
 * DYNAMIC CONTEXT BUILDER
 * ═══════════════════════
 *
 * WHY TOKEN ALLOCATION IS NEEDED
 * ──────────────────────────────
 * LLMs have a fixed context window (e.g. 12 000 tokens for Groq).  Our RAG
 * pipeline feeds THREE sources into that window — Memory, Retrieval, and
 * History.  Without allocation, a single verbose source (e.g. 40-page PDF
 * chunks) would monopolise the window and crowd out the other two, destroying
 * multi-source reasoning.
 *
 * Dynamic Token Allocation solves this by:
 *   1. Reserving a response buffer (2 000 tokens) for the LLM's output.
 *   2. Splitting the remaining budget across sources using INTENT-DRIVEN
 *      percentages (e.g. MEMORY_QUESTION gives Memory 45 %).
 *   3. Trimming each source independently to stay within its budget.
 *
 * HOW INTENT AFFECTS ALLOCATION
 * ─────────────────────────────
 *   MEMORY_QUESTION   → Memory 45%  — past facts dominate context
 *   DOCUMENT_QUESTION → Retrieval 70% — doc chunks are authoritative
 *   GENERAL_CHAT      → History 60%  — conversational flow is key
 *   GREETING          → History 85%  — only recent turns needed
 *
 * WHY TRIMMING OCCURS
 * ───────────────────
 * Retrieval returns the top-K most relevant items ranked by cosine similarity
 * or reranking score.  Their combined token footprint will almost always
 * EXCEED the per-source budget.  Without trimming, a single heavy source
 * consumes tokens intended for the others.  DTA enforces hard per-source caps
 * BEFORE the prompt is assembled, guaranteeing balanced multi-source context.
 */

const {
  getTokenAllocation,
  estimateTokens
} = require('./dynamicTokenAllocator');

// ── DTA Logger — full diagnostic output, suppressed in production ──────────
const {
  logAllocationHeader,
  logRawTokens,
  logUsedTokens,
  logSelectionStats,
  logUtilisationTable,
  logSummary
} = require('./dtaLogger');

/**
 * Trim conversation history to fit within the history token budget.
 * Keeps the MOST RECENT messages (reverses, fills greedily, re-reverses).
 */
function trimHistory(history = [], budget) {
  if (!Array.isArray(history) || budget <= 0) return [];

  const reversed = [...history].reverse();
  const selected = [];
  let usedTokens = 0;

  for (const message of reversed) {
    const tokens = estimateTokens(message.content);
    if (usedTokens + tokens > budget) continue;
    selected.push(message);
    usedTokens += tokens;
  }

  return selected.reverse();
}

/**
 * Trim retrieved document chunks to fit within the retrieval token budget.
 * Preserves the reranker's relevance ordering (first = most relevant).
 */
function trimDocuments(documents = [], budget) {
  if (!Array.isArray(documents) || budget <= 0) return [];

  const selected = [];
  let usedTokens = 0;

  for (const chunk of documents) {
    const tokens = estimateTokens(chunk.content);
    if (usedTokens + tokens > budget) continue;
    selected.push(chunk);
    usedTokens += tokens;
  }

  return selected;
}

/**
 * Trim semantic memories to fit within the memory token budget.
 * Sorts by importance (desc) → recency (desc) before greedy selection,
 * so the most important and recent memories survive the cut.
 */
function trimMemories(memories = [], budget) {
  if (!Array.isArray(memories) || budget <= 0) return [];

  const sorted = [...memories].sort((a, b) => {
    const importanceDiff = (b.importance || 0) - (a.importance || 0);
    if (importanceDiff !== 0) return importanceDiff;
    const recencyA = new Date(a.timestamp).getTime() || 0;
    const recencyB = new Date(b.timestamp).getTime() || 0;
    return recencyB - recencyA;
  });

  const selected = [];
  let usedTokens = 0;

  for (const memory of sorted) {
    const tokens = estimateTokens(memory.content);
    if (usedTokens + tokens > budget) continue;
    selected.push(memory);
    usedTokens += tokens;
  }

  return selected;
}

/**
 * Builds the final trimmed context for the LLM prompt.
 *
 * ── Insertion points in the RAG pipeline ────────────────────────────────────
 *   • AFTER  retrieval      (documentResults are available)
 *   • AFTER  reranking      (documentResults are scored and sorted)
 *   • AFTER  memory retrieval (memoryResults are available)
 *   • BEFORE prompt construction (the trimmed outputs feed buildContextMessages)
 * ────────────────────────────────────────────────────────────────────────────
 */
function buildDynamicContext({
  intent = 'GENERAL_CHAT',
  recentHistory = [],
  memoryResults = [],
  documentResults = [],
  userQuestion = '',
  strictDocumentMode = false
}) {
  // ┌───────────────────────────────────────────────────────────────────────┐
  // │  STEP 1 — Compute intent-driven budget allocation                   │
  // │  This happens BEFORE any trimming so we know each source's cap.     │
  // └───────────────────────────────────────────────────────────────────────┘
  const allocation = getTokenAllocation(intent);

  // ── LOGGER BLOCK 1: Header banner (intent + budgets) ──────────────────
  logAllocationHeader(allocation);

  // ┌───────────────────────────────────────────────────────────────────────┐
  // │  STEP 2 — Measure RAW token counts BEFORE trimming                  │
  // │  This proves that the retrieved content exceeds the budget and       │
  // │  that trimming is genuinely necessary.                              │
  // └───────────────────────────────────────────────────────────────────────┘
  const rawMemoryTokens = memoryResults.reduce(
    (sum, mem) => sum + estimateTokens(mem.content), 0
  );
  const rawRetrievalTokens = documentResults.reduce(
    (sum, doc) => sum + estimateTokens(doc.content), 0
  );
  const rawHistoryTokens = recentHistory.reduce(
    (sum, msg) => sum + estimateTokens(msg.content), 0
  );

  // ── LOGGER BLOCK 2: Raw token counts (BEFORE trimming) ────────────────
  logRawTokens({
    rawMemoryTokens,
    rawRetrievalTokens,
    rawHistoryTokens,
    allocation
  });

  // ┌───────────────────────────────────────────────────────────────────────┐
  // │  STEP 3 — Trim each source independently to its per-source budget   │
  // │  This is the core of Dynamic Token Allocation: each source can      │
  // │  only consume its allocated share, preventing context monopoly.     │
  // └───────────────────────────────────────────────────────────────────────┘
  const selectedHistory   = trimHistory(recentHistory, allocation.historyBudget);
  const selectedDocuments = trimDocuments(documentResults, allocation.retrievalBudget);
  const selectedMemories  = trimMemories(memoryResults, allocation.memoryBudget);

  // ┌───────────────────────────────────────────────────────────────────────┐
  // │  STEP 4 — Measure ACTUAL token counts AFTER trimming                │
  // │  These numbers show how much of each budget was actually consumed.   │
  // └───────────────────────────────────────────────────────────────────────┘
  const actualHistoryTokens = selectedHistory.reduce(
    (sum, msg) => sum + estimateTokens(msg.content), 0
  );
  const actualDocumentTokens = selectedDocuments.reduce(
    (sum, doc) => sum + estimateTokens(doc.content), 0
  );
  const actualMemoryTokens = selectedMemories.reduce(
    (sum, mem) => sum + estimateTokens(mem.content), 0
  );

  // ── LOGGER BLOCK 3: Used token counts (AFTER trimming) ────────────────
  logUsedTokens({
    actualMemoryTokens,
    actualRetrievalTokens: actualDocumentTokens,
    actualHistoryTokens,
    allocation
  });

  // ── LOGGER BLOCK 4: Selection statistics (retrieved vs selected) ──────
  logSelectionStats({
    retrievedMemories: memoryResults.length,
    selectedMemories:  selectedMemories.length,
    retrievedChunks:   documentResults.length,
    selectedChunks:    selectedDocuments.length,
    retrievedHistory:  recentHistory.length,
    selectedHistory:   selectedHistory.length
  });

  // ── LOGGER BLOCK 5: Budget utilisation table (console.table) ──────────
  logUtilisationTable({
    actualMemoryTokens,
    actualRetrievalTokens: actualDocumentTokens,
    actualHistoryTokens,
    allocation
  });

  // ── LOGGER BLOCK 6: Final summary banner ──────────────────────────────
  logSummary({
    allocation,
    actualMemoryTokens,
    actualRetrievalTokens: actualDocumentTokens,
    actualHistoryTokens
  });

  return {
    memoryResults: selectedMemories,
    documentResults: selectedDocuments,
    recentHistory: selectedHistory,
    question: userQuestion,
    allocation: {
      ...allocation,
      actualMemoryTokens,
      actualDocumentTokens,
      actualHistoryTokens
    }
  };
}

module.exports = {
  buildDynamicContext,
  trimHistory,
  trimDocuments,
  trimMemories
};
