/**
 * ─────────────────────────────────────────────────────────────────────────────
 * DTA LOGGER  —  Dynamic Token Allocation Debug Logger
 * ─────────────────────────────────────────────────────────────────────────────
 *
 * WHY THIS MODULE EXISTS
 * ──────────────────────
 * Dynamic Token Allocation (DTA) divides the LLM's available context window
 * across three sources — Memory, Retrieval, and History — using percentages
 * that shift depending on the classified query intent.
 *
 * Without visibility into these calculations the system is a black box.
 * This logger makes DTA OBSERVABLE and PROVABLE during demos and reviews:
 *
 *   • Shows the exact budget per source BEFORE any trimming occurs
 *   • Proves that raw retrieved content EXCEEDS the per-source budget
 *   • Shows how much was KEPT after trimming (the "used" column)
 *   • Renders a console.table so utilisation is readable at a glance
 *   • Prints a final summary banner that confirms the total context used
 *
 * HOW INTENT AFFECTS ALLOCATION
 * ──────────────────────────────
 *   MEMORY_QUESTION  →  Memory 45% | Retrieval 25% | History 30%
 *     Past-conversation queries need heavy memory context.
 *
 *   DOCUMENT_QUESTION / DOCUMENT_QA  →  Memory 10% | Retrieval 70% | History 20%
 *     Document grounding queries must dominate with retrieved chunks.
 *
 *   GENERAL_CHAT  →  Memory 20% | Retrieval 20% | History 60%
 *     Conversational flow relies primarily on the recent dialogue.
 *
 *   GREETING / SMALL_TALK  →  History-heavy; memory and retrieval minimal.
 *
 * GUARD
 * ─────
 * All output is suppressed when NODE_ENV === 'production'.
 * Import only from dynamicContextBuilder.js — do not call directly.
 * ─────────────────────────────────────────────────────────────────────────────
 */

'use strict';

// ── Dev-mode guard ─────────────────────────────────────────────────────────────
// Every log call runs through this flag so the entire logging system is a
// zero-cost no-op in production with no scattered if-checks throughout the app.
const IS_DEV = process.env.NODE_ENV !== 'production';

function _log(...args) {
  if (IS_DEV) console.log(...args);
}

// ═════════════════════════════════════════════════════════════════════════════
// BLOCK 1 — Header Banner
// Shows: intent, total available context, response reserve, per-source budgets.
// INSERTION POINT: right after getTokenAllocation(), before any trimming.
// ═════════════════════════════════════════════════════════════════════════════
function logAllocationHeader(allocation) {
  if (!IS_DEV) return;

  _log('\n=====================================');
  _log('   DYNAMIC TOKEN ALLOCATION');
  _log('=====================================');
  _log('');
  _log(`  Intent            : ${allocation.intent}`);
  _log(`  Available Context : ${allocation.availableContext} tokens`);
  _log(`  Response Reserve  : ${allocation.responseReserve} tokens (held back for LLM output)`);
  _log('');
  _log('  Budget Allocation:');
  _log(`    Memory    : ${allocation.memoryBudget}  (${Math.round(allocation.memoryPercent * 100)}% of available)`);
  _log(`    Retrieval : ${allocation.retrievalBudget}  (${Math.round(allocation.retrievalPercent * 100)}% of available)`);
  _log(`    History   : ${allocation.historyBudget}  (${Math.round(allocation.historyPercent * 100)}% of available)`);
  _log('');
  _log('  Why intent affects allocation:');
  _log('    MEMORY_QUESTION   → Memory 45%  — past facts must dominate context');
  _log('    DOCUMENT_QUESTION → Retrieval 70% — doc chunks are the authoritative source');
  _log('    GENERAL_CHAT      → History 60%  — conversational flow is paramount');
  _log('    GREETING/SMALL_TALK→ History 80–85% — only recent turns needed');
  _log('');
  _log('=====================================');
}

// ═════════════════════════════════════════════════════════════════════════════
// BLOCK 2 — Raw Token Counts  (BEFORE trimming)
//
// WHY TRIMMING OCCURS
// ───────────────────
// Retrieval returns the top-K most relevant items ranked by cosine similarity.
// Those K items may individually fit, but their combined token footprint will
// often exceed the per-source budget — especially for large document chunks or
// verbose conversation histories. Without trimming a single heavy source would
// consume tokens intended for the others, collapsing multi-source retrieval
// into single-source retrieval. DTA prevents that by enforcing hard per-source
// caps BEFORE the prompt is assembled.
//
// INSERTION POINT: after computing rawXxxTokens, before calling trimXxx().
// ═════════════════════════════════════════════════════════════════════════════
function logRawTokens({ rawMemoryTokens, rawRetrievalTokens, rawHistoryTokens, allocation }) {
  if (!IS_DEV) return;

  const totalRaw = rawMemoryTokens + rawRetrievalTokens + rawHistoryTokens;
  const overflow  = totalRaw - allocation.availableContext;

  _log('\n  ── Raw Token Counts (BEFORE trimming) ──────────────────────');
  _log(`  Raw Memory Tokens    : ${rawMemoryTokens}  (budget: ${allocation.memoryBudget})`);
  _log(`  Raw Retrieval Tokens : ${rawRetrievalTokens}  (budget: ${allocation.retrievalBudget})`);
  _log(`  Raw History Tokens   : ${rawHistoryTokens}  (budget: ${allocation.historyBudget})`);
  _log(`  ─────────────────────────────────────────────────────────────`);
  _log(`  Total Raw            : ${totalRaw}  (available: ${allocation.availableContext})`);

  if (overflow > 0) {
    _log(`  ⚠️   Context overflow: +${overflow} tokens — trimming is ACTIVE`);
  } else {
    _log(`  ✅  Within budget — trimming is a pass-through for this request`);
  }
  _log('');
}

// ═════════════════════════════════════════════════════════════════════════════
// BLOCK 3 — Used Token Counts  (AFTER trimming)
// Shows exactly how many tokens each source consumed from its budget.
// INSERTION POINT: after trimXxx() calls, once actualXxxTokens are computed.
// ═════════════════════════════════════════════════════════════════════════════
function logUsedTokens({ actualMemoryTokens, actualRetrievalTokens, actualHistoryTokens, allocation }) {
  if (!IS_DEV) return;

  _log('  ── Token Usage (AFTER trimming) ─────────────────────────────');
  _log(`  Memory Used    : ${actualMemoryTokens.toString().padStart(5)} / ${allocation.memoryBudget}`);
  _log(`  Retrieval Used : ${actualRetrievalTokens.toString().padStart(5)} / ${allocation.retrievalBudget}`);
  _log(`  History Used   : ${actualHistoryTokens.toString().padStart(5)} / ${allocation.historyBudget}`);
  _log('');
}

// ═════════════════════════════════════════════════════════════════════════════
// BLOCK 4 — Selection Statistics
// Proves the trimming decision: how many items were retrieved vs selected.
// INSERTION POINT: after trimXxx() calls.
// ═════════════════════════════════════════════════════════════════════════════
function logSelectionStats({
  retrievedMemories, selectedMemories,
  retrievedChunks,   selectedChunks,
  retrievedHistory,  selectedHistory
}) {
  if (!IS_DEV) return;

  _log('  ── Selection Statistics ─────────────────────────────────────');
  _log(`  Retrieved Memories            : ${retrievedMemories}`);
  _log(`  Selected Memories (in budget) : ${selectedMemories}`);
  _log('');
  _log(`  Retrieved Chunks              : ${retrievedChunks}`);
  _log(`  Selected Chunks   (in budget) : ${selectedChunks}`);
  _log('');
  _log(`  Retrieved History Messages    : ${retrievedHistory}`);
  _log(`  Selected History  (in budget) : ${selectedHistory}`);
  _log('');
}

// ═════════════════════════════════════════════════════════════════════════════
// BLOCK 5 — Budget Utilisation Table
// console.table renders a clean grid: Source | Budget | Used | Util%
// Perfect for demo screenshots and mentor review.
// INSERTION POINT: after all trimming and usage calculations.
// ═════════════════════════════════════════════════════════════════════════════
function logUtilisationTable({ actualMemoryTokens, actualRetrievalTokens, actualHistoryTokens, allocation }) {
  if (!IS_DEV) return;

  _log('  ── Budget Utilisation Table ──────────────────────────────────');

  // Guard against divide-by-zero when a budget is 0 (e.g. greeting intent)
  const pct = (used, budget) =>
    budget > 0 ? `${Math.round((used / budget) * 100)}%` : 'N/A';

  const tableData = [
    {
      Source   : 'Memory',
      Budget   : allocation.memoryBudget,
      Used     : actualMemoryTokens,
      'Util%'  : pct(actualMemoryTokens,    allocation.memoryBudget)
    },
    {
      Source   : 'Retrieval',
      Budget   : allocation.retrievalBudget,
      Used     : actualRetrievalTokens,
      'Util%'  : pct(actualRetrievalTokens, allocation.retrievalBudget)
    },
    {
      Source   : 'History',
      Budget   : allocation.historyBudget,
      Used     : actualHistoryTokens,
      'Util%'  : pct(actualHistoryTokens,   allocation.historyBudget)
    }
  ];

  if (IS_DEV) console.table(tableData);
  _log('');
}

// ═════════════════════════════════════════════════════════════════════════════
// BLOCK 6 — Final Summary Banner
// A compact top-level recap that is easy to grep from long server logs.
// INSERTION POINT: at the very end of buildDynamicContext(), before return.
// ═════════════════════════════════════════════════════════════════════════════
function logSummary({ allocation, actualMemoryTokens, actualRetrievalTokens, actualHistoryTokens }) {
  if (!IS_DEV) return;

  const totalUsed  = actualMemoryTokens + actualRetrievalTokens + actualHistoryTokens;
  const totalUtil  = allocation.availableContext > 0
    ? Math.round((totalUsed / allocation.availableContext) * 100)
    : 0;

  _log('=====================================');
  _log('   DYNAMIC TOKEN SUMMARY');
  _log('=====================================');
  _log('');
  _log(`  Intent : ${allocation.intent}`);
  _log('');
  _log(`  Memory    : ${actualMemoryTokens} / ${allocation.memoryBudget}`);
  _log(`  Retrieval : ${actualRetrievalTokens} / ${allocation.retrievalBudget}`);
  _log(`  History   : ${actualHistoryTokens} / ${allocation.historyBudget}`);
  _log('');
  _log(`  Total Context Used : ${totalUsed} / ${allocation.availableContext}  (${totalUtil}% utilisation)`);
  _log('=====================================\n');
}

module.exports = {
  logAllocationHeader,
  logRawTokens,
  logUsedTokens,
  logSelectionStats,
  logUtilisationTable,
  logSummary
};
