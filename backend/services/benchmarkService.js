const fs = require('fs');
const path = require('path');
const { retrieve } = require('./retrieverService');
const { getRetrievalConfig } = require('../config/retrievalConfig');
const {
  aggregateRetrievalMetrics,
  formatEvaluationReport
} = require('../evaluation/metrics');

const datasetPath = path.join(__dirname, '../benchmarks/benchmarkDataset.json');

async function runBenchmark(client, options = {}) {
  if (!fs.existsSync(datasetPath)) {
    console.error('❌ Benchmark dataset not found at', datasetPath);
    return { error: 'Dataset missing' };
  }

  const cfg = getRetrievalConfig(options);
  const k = options.k ?? 5;
  const queries = JSON.parse(fs.readFileSync(datasetPath, 'utf8'));
  const evalResults = [];

  console.log(`\n🚀 BENCHMARK: ${queries.length} queries | topK=${cfg.retrievalTopK} | fusion=${cfg.fusionStrategy}`);

  for (const item of queries) {
    const { query, expectedFile, sessionId = null } = item;

    try {
      const retrieved = await retrieve(client, query, sessionId, null, {
        alpha: cfg.vectorWeight,
        limit: cfg.retrievalTopK,
        strategy: cfg.fusionStrategy,
        retrievalMode: options.retrievalMode || 'hybrid'
      });

      const retrievedFiles = retrieved.map(r => r.fileName);
      const rankIndex = retrievedFiles.indexOf(expectedFile);
      const matchFound = rankIndex !== -1;

      evalResults.push({
        query,
        expectedFile,
        retrievedFiles,
        retrievedIds: retrievedFiles,
        relevantIds: [expectedFile],
        matchFound,
        firstRelevantRank: matchFound ? rankIndex + 1 : 0,
        totalRetrieved: retrievedFiles.length
      });
    } catch (err) {
      console.error(`🔥 Benchmark query failed: ${err.message}`);
    }
  }

  const metrics = aggregateRetrievalMetrics(evalResults, k);
  const report = formatEvaluationReport(metrics, evalResults);

  console.log('\n=================================================');
  console.log('📊 BENCHMARK REPORT');
  Object.entries(report.summary).forEach(([key, val]) => console.log(`   ${key}: ${val}`));
  console.log('=================================================\n');

  return report;
}

module.exports = { runBenchmark };
