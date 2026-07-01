/**
 * MONITORING SERVICE
 *
 * Per-request performance and quality metrics store.
 * Tracks latency, token usage, confidence, and error rate.
 * Exposes aggregate stats (p50/p95/p99) for GET /api/metrics.
 *
 * Storage: in-process ring buffer (max 1000 entries, oldest evicted).
 */

const COLLECTIONS = require('../config/collections');
const MAX_ENTRIES = 1000;
const requests = [];
let totalRequests = 0;
let totalErrors = 0;
const startTime = Date.now();

/**
 * Record a completed pipeline request and persist to Weaviate.
 */
async function recordRequest(metrics = {}, client = null) {
  totalRequests++;
  if (metrics.isError) totalErrors++;

  const entry = {
    ...metrics,
    recordedAt: new Date().toISOString(),
    requestNumber: totalRequests
  };

  // Ring buffer
  if (requests.length >= MAX_ENTRIES) {
    requests.shift();
  }
  requests.push(entry);

  // Task 5: Persistent storage (Async Dual-Write)
  if (client) {
    persistMetric(client, entry).catch(err => console.error('⚠️ Metric persistence failed:', err));
  }
}

/**
 * Async persistence helper.
 */
async function persistMetric(client, entry) {
  try {
    await client.collections.get(COLLECTIONS.REQUEST_METRICS).data.insert({
      properties: {
        requestNumber: entry.requestNumber,
        sessionId: entry.sessionId,
        recordedAt: entry.recordedAt,
        latenciesJson: JSON.stringify(entry.latencies || {}),
        tokenUsageJson: JSON.stringify(entry.tokenUsage || {}),
        confidenceScore: entry.confidenceScore || 0,
        intent: entry.intent || 'unknown',
        isError: !!entry.isError
      }
    });
  } catch (err) {
    throw err;
  }
}

/**
 * Sync in-memory stats with Weaviate on startup.
 */
async function syncFromWeaviate(client) {
  try {
    const result = await client.collections.get(COLLECTIONS.REQUEST_METRICS).query.fetchObjects({
      limit: MAX_ENTRIES,
      sort: { sorts: [{ property: 'recordedAt', ascending: false }] }
    });

    if (result.objects.length > 0) {
      const items = result.objects.map(obj => {
        const p = obj.properties;
        return {
          ...p,
          latencies: JSON.parse(p.latenciesJson || '{}'),
          tokenUsage: JSON.parse(p.tokenUsageJson || '{}')
        };
      }).reverse();

      requests.length = 0;
      requests.push(...items);
      totalRequests = items.length ? Math.max(...items.map(i => i.requestNumber)) : 0;
      totalErrors = items.filter(i => i.isError).length;
      console.log(`📊 Loaded ${items.length} historical request metrics from Weaviate.`);
    }
  } catch (err) {
    console.error('⚠️ Failed to sync metrics from Weaviate:', err);
  }
}


/**
 * Compute percentile for a sorted numeric array.
 */
function percentile(sortedArr, p) {
  if (!sortedArr.length) return 0;
  const idx = Math.ceil((p / 100) * sortedArr.length) - 1;
  return sortedArr[Math.max(0, idx)];
}

/**
 * Get p50, p95, p99 statistics for a numeric field across all stored requests.
 */
function getLatencyStats(field) {
  const values = requests
    .map(r => r[field])
    .filter(v => typeof v === 'number' && v >= 0)
    .sort((a, b) => a - b);

  if (!values.length) return { p50: 0, p95: 0, p99: 0, avg: 0, min: 0, max: 0 };

  const avg = values.reduce((s, v) => s + v, 0) / values.length;
  return {
    p50: percentile(values, 50),
    p95: percentile(values, 95),
    p99: percentile(values, 99),
    avg: parseFloat(avg.toFixed(2)),
    min: values[0],
    max: values[values.length - 1]
  };
}

/**
 * Aggregate metrics across all stored requests.
 * @returns {object} Aggregate statistics
 */
function getAggregateMetrics() {
  const count = requests.length;
  const uptimeMs = Date.now() - startTime;

  if (!count) {
    return {
      totalRequests,
      totalErrors,
      errorRate: 0,
      uptimeMs,
      requestsInWindow: 0,
      latency: {},
      confidence: {},
      intentBreakdown: {}
    };
  }

  const errorRate = totalRequests > 0
    ? parseFloat((totalErrors / totalRequests).toFixed(4))
    : 0;

  // Confidence score distribution
  const confScores = requests
    .map(r => r.confidenceScore)
    .filter(v => typeof v === 'number');
  const avgConfidence = confScores.length
    ? parseFloat((confScores.reduce((s, v) => s + v, 0) / confScores.length).toFixed(4))
    : 0;

  const levelCounts = { High: 0, Medium: 0, Low: 0 };
  requests.forEach(r => {
    if (r.confidenceLevel && levelCounts[r.confidenceLevel] !== undefined) {
      levelCounts[r.confidenceLevel]++;
    }
  });

  // Intent breakdown
  const intentBreakdown = {};
  requests.forEach(r => {
    if (r.intent) {
      intentBreakdown[r.intent] = (intentBreakdown[r.intent] || 0) + 1;
    }
  });

  // Token usage averages
  const tokenEntries = requests.filter(r => r.tokenUsage);
  const avgTokens = tokenEntries.length
    ? Math.round(tokenEntries.reduce((s, r) => s + (r.tokenUsage.total || 0), 0) / tokenEntries.length)
    : 0;

  return {
    totalRequests,
    totalErrors,
    errorRate,
    uptimeMs,
    uptimeHuman: formatUptime(uptimeMs),
    requestsInWindow: count,
    latency: {
      total: getLatencyStats('totalTime'),
      retrieval: getLatencyStats('retrievalTime'),
      reranking: getLatencyStats('rerankingTime'),
      compression: getLatencyStats('compressionTime'),
      memory: getLatencyStats('memoryTime'),
      groq: getLatencyStats('groqLatency'),
      agents: aggregateAgentStats()
    },
    confidence: {
      average: avgConfidence,
      levelDistribution: levelCounts
    },
    tokens: {
      averageTotal: avgTokens
    },
    intentBreakdown
  };
}

/**
 * Get the N most recent request entries.
 * @param {number} n
 * @returns {Array}
 */
function getRecentRequests(n = 20) {
  return requests.slice(-n).reverse();
}

/**
 * Reset all stored metrics (for testing).
 */
function reset() {
  requests.length = 0;
  totalRequests = 0;
  totalErrors = 0;
}

function formatUptime(ms) {
  const s = Math.floor(ms / 1000);
  const m = Math.floor(s / 60);
  const h = Math.floor(m / 60);
  if (h > 0) return `${h}h ${m % 60}m`;
  if (m > 0) return `${m}m ${s % 60}s`;
  return `${s}s`;
}

function aggregateAgentStats() {
  const stats = {};
  requests.forEach(r => {
    if (r.agentStats && Array.isArray(r.agentStats)) {
      r.agentStats.forEach(s => {
        if (!stats[s.agent]) stats[s.agent] = [];
        stats[s.agent].push(s.ms);
      });
    }
  });

  const result = {};
  for (const agent in stats) {
    const values = stats[agent].sort((a, b) => a - b);
    const avg = values.reduce((s, v) => s + v, 0) / values.length;
    result[agent] = {
      p50: percentile(values, 50),
      p95: percentile(values, 95),
      avg: parseFloat(avg.toFixed(2))
    };
  }
  return result;
}

exports.recordRequest = recordRequest;
exports.getAggregateMetrics = getAggregateMetrics;
exports.getRecentRequests = getRecentRequests;
exports.syncFromWeaviate = syncFromWeaviate;
exports.reset = reset;
