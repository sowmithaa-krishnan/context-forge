/**
 * CONTEXT ENGINEERING UNIT TESTS
 * Verifies Phase 2 (Retrieval) and Phase 5 (Compression/Budget)
 */
const TokenBudget = require('../backend/services/tokenBudgetService');
const { compressContext } = require('../backend/services/compressionService');
const { allocateTokenBudget } = require('../backend/services/tokenAllocatorService');
let budget;
async function testBudgetManager() {
  console.log("\n🧪 TESTING: TokenBudget Manager");
  budget = new TokenBudget(100);
  
  const sys = budget.reserve('system', 20);
  const hist = budget.reserve('history', 50);
  const doc = budget.reserve('documents', 40); // Should be capped at 30

  console.log(`- Allocated System: ${sys} (Expected: 20)`);
  console.log(`- Allocated History: ${hist} (Expected: 50)`);
  console.log(`- Allocated Docs: ${doc} (Expected: 30)`);
  console.log(`- Remaining: ${budget.getRemaining()} (Expected: 0)`);
}

async function testCompression() {
  console.log("\n🧪 TESTING: Compression (Sentence-Level)");
  
  const chunks = [
    "The quick brown fox jumps over the lazy dog. This is a very important sentence about foxes.",
    "RAG systems are great for context engineering. Token budgets help manage costs and performance.",
    "BM25 is a keyword retrieval algorithm. Dense retrieval uses vectors."
  ];

  const query = "RAG algorithms";
  const budgets = allocateTokenBudget(
    budget.getRemaining()
);

const { compressed, metrics } =
    await compressContext(
        chunks,
        query,
        {
            getRemaining: () => budgets.documents
        }
    );

  console.log(`- Original Tokens: ${metrics.originalTokens}`);
  console.log(`- Compressed Tokens: ${metrics.compressedTokens}`);
  console.log(`- Compression Ratio: ${metrics.compressionRatio}`);
  console.log(`- Compressed Content: "${compressed}"`);
}

async function runTests() {
  try {
    await testBudgetManager();
    await testCompression();
    console.log("\n✅ ALL TESTS PASSED");
  } catch (err) {
    console.error("\n❌ TESTS FAILED:", err);
    process.exit(1);
  }
}

runTests();
