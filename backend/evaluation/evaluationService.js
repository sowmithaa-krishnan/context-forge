/**
 * EVALUATION SERVICE
 *
 * Wraps existing evaluation/metrics.js functions into a full evaluation pipeline.
 * Runs batch evaluation against a dataset, produces per-query and aggregate metrics.
 *
 * Reuses: aggregateRetrievalMetrics, formatEvaluationReport from metrics.js
 * Reuses: retrieve from retrieverService.js
 */

const fs = require('fs');
const path = require('path');
const {
  precisionAtK,
  recallAtK,
  mrr,
  ndcgAtK,
  contextPrecision,
  contextRecall,
  aggregateRetrievalMetrics,
  formatEvaluationReport
} = require('./metrics');

const defaultDatasetPath = path.join(__dirname, '../benchmarks/benchmarkDataset.json');
const reportDir = path.join(__dirname, '../benchmarks/reports');
let lastReport = null;

/**
 * Run batch evaluation for a list of queries against the live retrieval pipeline.
 *
 * @param {object} client - Weaviate client
 * @param {Array}  dataset - Array of { query, expectedFile, sessionId?, relevantIds? }
 * @param {object} options - { k, retrievalMode, topK }
 * @returns {object} Full evaluation report { summary, metrics, details, perQuery }
 */
async function runEvaluation(client, dataset, options = {}) {
  const { retrieve } = require('../services/retrieverService');
  const k = options.k ?? 5;
  const evalResults = [];
  const perQueryMetrics = [];

  console.log(`\n📊 EVALUATION: ${dataset.length} queries | k=${k}`);

  for (const item of dataset) {
    const { query, expectedFile, sessionId = null, relevantIds } = item;
    const queryRelevantIds = relevantIds || (expectedFile ? [expectedFile] : []);

    let retrievedFiles = [];
    let retrievedIds = [];
    let durationMs = 0;
    let error = null;

    try {
      const start = Date.now();
      const retrieved = await retrieve(client, query, sessionId, null, {
        limit: options.topK ?? 10,
        retrievalMode: options.retrievalMode || 'hybrid'
      });
      durationMs = Date.now() - start;

      retrievedFiles = retrieved.map(r => r.fileName);
      retrievedIds = retrievedFiles;
    } catch (err) {
      error = err.message;
      console.error(`⚠️ Eval query failed: "${query}" — ${err.message}`);
    }

    const rankIndex = retrievedIds.indexOf(queryRelevantIds[0]);
    const matchFound = rankIndex !== -1;
    const firstRelevantRank = matchFound ? rankIndex + 1 : 0;

    const qMrr = firstRelevantRank > 0 ? 1 / firstRelevantRank : 0;
    const qPrecision = precisionAtK(retrievedIds, queryRelevantIds, k);
    const qRecall = recallAtK(retrievedIds, queryRelevantIds, k);
    const qNdcg = ndcgAtK(retrievedIds, queryRelevantIds, k);
    const qCtxPrecision = contextPrecision(retrievedIds, queryRelevantIds);
    const qCtxRecall = contextRecall(retrievedIds, queryRelevantIds);

    const queryResult = {
      query,
      expectedFile: queryRelevantIds[0] || null,
      retrievedFiles,
      retrievedIds,
      relevantIds: queryRelevantIds,
      matchFound,
      firstRelevantRank,
      totalRetrieved: retrievedIds.length,
      durationMs,
      error: error || null
    };

    evalResults.push(queryResult);

    perQueryMetrics.push({
      query,
      mrr: parseFloat(qMrr.toFixed(4)),
      ndcg: parseFloat(qNdcg.toFixed(4)),
      precision: parseFloat(qPrecision.toFixed(4)),
      recall: parseFloat(qRecall.toFixed(4)),
      contextPrecision: parseFloat(qCtxPrecision.toFixed(4)),
      contextRecall: parseFloat(qCtxRecall.toFixed(4)),
      matchFound,
      firstRelevantRank,
      durationMs,
      error: error || null,
      visualization: {
        rank: firstRelevantRank,
        retrievedCount: retrievedIds.length,
        scores: {
          mrr: qMrr,
          pAtK: qPrecision,
          rAtK: qRecall
        }
      }
    });
  }

  const metrics = aggregateRetrievalMetrics(evalResults, k);
  const report = formatEvaluationReport(metrics, evalResults);

  const finalReport = {
    ...report,
    perQuery: perQueryMetrics,
    options: { k, retrievalMode: options.retrievalMode || 'hybrid', topK: options.topK ?? 10 },
    totalDurationMs: perQueryMetrics.reduce((s, m) => s + (m.durationMs || 0), 0)
  };

  // Cache last report in memory and persist to disk
  lastReport = finalReport;
  await saveReport(finalReport);

  console.log(`✅ EVALUATION COMPLETE: MRR=${metrics.mrr.toFixed(3)} | NDCG@${k}=${metrics.ndcgAtK.toFixed(3)} | P@${k}=${metrics.precisionAtK.toFixed(3)}`);
  return finalReport;
}

/**
 * Run evaluation using the default benchmark dataset file.
 */
async function runEvaluationFromDataset(client, options = {}) {
  const datasetPath = options.datasetPath || defaultDatasetPath;

  if (!fs.existsSync(datasetPath)) {
    throw new Error(`Benchmark dataset not found at ${datasetPath}`);
  }

  const dataset = JSON.parse(fs.readFileSync(datasetPath, 'utf8'));
  return runEvaluation(client, dataset, options);
}

/**
 * Persist report to disk as timestamped JSON.
 */
async function saveReport(report) {
  try {
    if (!fs.existsSync(reportDir)) {
      fs.mkdirSync(reportDir, { recursive: true });
    }
    const filename = `eval_${new Date().toISOString().replace(/[:.]/g, '-')}.json`;
    const filePath = path.join(reportDir, filename);
    fs.writeFileSync(filePath, JSON.stringify(report, null, 2));

    // Also write a stable "latest" file
    fs.writeFileSync(path.join(reportDir, 'latest.json'), JSON.stringify(report, null, 2));
    console.log(`📝 Evaluation report saved: ${filename}`);
  } catch (err) {
    console.error('⚠️ Could not persist evaluation report:', err.message);
  }
}

/**
 * Get the last evaluation report (in-memory cache or from disk).
 */
function getLastReport() {
  if (lastReport) return lastReport;

  const latestPath = path.join(reportDir, 'latest.json');
  if (fs.existsSync(latestPath)) {
    try {
      return JSON.parse(fs.readFileSync(latestPath, 'utf8'));
    } catch {
      return null;
    }
  }
  return null;
}

module.exports = {
  runEvaluation,
  runEvaluationFromDataset,
  getLastReport
};
