const fs = require('fs');
const path = require('path');
const { runEvaluation } = require('./evaluationService');

const benchmarkDir = path.join(__dirname, '../benchmarks');
const historyPath = path.join(benchmarkDir, 'history.json');

/**
 * BENCHMARK SERVICE
 * Runs automated benchmarks and maintains historical score tracking.
 */

async function runBenchmark(client, options = {}) {
  const { k = 5, retrievalMode = 'hybrid' } = options;
  console.log(`🚀 Starting Automated Benchmark (k=${k}, mode=${retrievalMode})...`);
  
  const report = await runEvaluation(client, null, options);
  
  // Track historical scores
  await recordBenchmarkHistory(report.metrics);
  
  return report;
}

async function recordBenchmarkHistory(metrics) {
  try {
    let history = [];
    if (fs.existsSync(historyPath)) {
      history = JSON.parse(fs.readFileSync(historyPath, 'utf8'));
    }
    
    history.push({
      timestamp: new Date().toISOString(),
      mrr: metrics.mrr,
      ndcg: metrics.ndcgAtK,
      precision: metrics.precisionAtK,
      recall: metrics.recallAtK
    });
    
    // Keep last 50 runs
    if (history.length > 50) history.shift();
    
    fs.writeFileSync(historyPath, JSON.stringify(history, null, 2));
  } catch (err) {
    console.error('⚠️ Could not record benchmark history:', err.message);
  }
}

async function getBenchmarkHistory() {
  if (fs.existsSync(historyPath)) {
    return JSON.parse(fs.readFileSync(historyPath, 'utf8'));
  }
  return [];
}

module.exports = {
  runBenchmark,
  getBenchmarkHistory
};
