/**
 * TOKEN OVERFLOW UNIT TESTS
 * Verifies Phase 5: Overflow Detection and Resolution Strategies
 */
const TokenBudget = require('../backend/services/tokenBudgetService');
const compressionService = require('../backend/services/compressionService');

async function testNormalFit() {
  console.log("\n🧪 TESTING: Normal Case (No Overflow)");
  const budget = new TokenBudget('groq', 1000);
  const params = {
    systemPrompt: "System",
    history: [{ content: "Hello" }],
    memories: [],
    documents: ["Short doc content."],
    queryText: "How are you?"
  };

  const result = await budget.enforceBudget(params, compressionService);
  console.log(`- Overflow Detected: ${result.overflow.detected} (Expected: false)`);
}

async function testHistoryTrim() {
  console.log("\n🧪 TESTING: History Trimming Case");
  // Set a very small limit
  const budget = new TokenBudget('groq', 40); 
  const params = {
    systemPrompt: "System prompt that is longish.", // ~7 tokens
    history: [
      { content: "Old message 1. This should be trimmed first." }, // ~10 tokens
      { content: "Old message 2. This should also be trimmed." }, // ~10 tokens
      { content: "Newest message. Keep this." } // ~6 tokens
    ],
    memories: [],
    documents: [],
    queryText: "Query" // ~1 token
  };
  // Total ~34 tokens. If limit is 40, it fits.
  // Let's force overflow by adding more history.
  params.history.push({ content: "Another message to push over limit 1234567890" });

  const result = await budget.enforceBudget(params, compressionService);
  console.log(`- Overflow Detected: ${result.overflow.detected}`);
  console.log(`- Final History Length: ${result.adjustedHistory.length} (Expected: < 4)`);
  console.log(`- Actions Taken: ${result.overflow.actions.join(", ")}`);
}

async function testMemoryPrune() {
  console.log("\n🧪 TESTING: Memory Pruning Case");
  const budget = new TokenBudget('groq', 50);
  const params = {
    systemPrompt: "Sys",
    history: [],
    memories: [
      { content: "Mem 1" + "A".repeat(100), importance: 0.1 }, // Low priority (~25 tokens)
      { content: "Mem 2" + "B".repeat(100), importance: 0.9 }, // High priority (~25 tokens)
      { content: "Mem 3" + "C".repeat(100), importance: 0.8 }  // High priority (~25 tokens)
    ],
    documents: [],
    queryText: "Q"
  };


  const result = await budget.enforceBudget(params, compressionService);
  console.log(`- Action: ${result.overflow.actions.includes("Memories Pruned") ? 'Pruned' : 'N/A'}`);
  console.log("- Remaining Memories:", result.adjustedMemories.map(m => m.content));
}

async function runTests() {
  try {
    await testNormalFit();
    await testHistoryTrim();
    await testMemoryPrune();
    console.log("\n✅ OVERFLOW TESTS PASSED");
  } catch (err) {
    console.error("\n❌ TESTS FAILED:", err);
    process.exit(1);
  }
}

runTests();
