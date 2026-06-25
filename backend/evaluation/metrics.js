/**
 * Retrieval & generation evaluation metrics.
 * Dashboard-ready aggregate functions.
 */

function precisionAtK(retrievedIds, relevantIds, k) {
  if (!retrievedIds.length || !relevantIds.length) return 0;
  const topK = retrievedIds.slice(0, k);
  const relevantSet = new Set(relevantIds);
  const hits = topK.filter(id => relevantSet.has(id)).length;
  return hits / k;
}

function recallAtK(retrievedIds, relevantIds, k) {
  if (!relevantIds.length) return 0;
  const topK = retrievedIds.slice(0, k);
  const relevantSet = new Set(relevantIds);
  const hits = topK.filter(id => relevantSet.has(id)).length;
  return hits / relevantIds.length;
}

function hitRate(results, matchFn) {
  if (!results.length) return 0;
  return results.filter(matchFn).length / results.length;
}

function mrr(results, rankFn) {
  if (!results.length) return 0;
  let total = 0;
  for (const r of results) {
    const rank = rankFn(r);
    if (rank > 0) total += 1 / rank;
  }
  return total / results.length;
}

function ndcgAtK(retrievedIds, relevantIds, k, grades = null) {
  if (!relevantIds.length) return 0;
  const topK = retrievedIds.slice(0, k);
  const gradeMap = grades || Object.fromEntries(relevantIds.map((id, i) => [id, relevantIds.length - i]));

  const dcg = topK.reduce((sum, id, i) => {
    const rel = gradeMap[id] ?? 0;
    return sum + (rel > 0 ? rel / Math.log2(i + 2) : 0);
  }, 0);

  const ideal = [...relevantIds]
    .map(id => gradeMap[id] ?? 1)
    .sort((a, b) => b - a)
    .slice(0, k)
    .reduce((sum, rel, i) => sum + rel / Math.log2(i + 2), 0);

  return ideal > 0 ? dcg / ideal : 0;
}

/** Context precision: fraction of retrieved chunks that are relevant */
function contextPrecision(retrievedIds, relevantIds) {
  if (!retrievedIds.length) return 0;
  const relevantSet = new Set(relevantIds);
  const hits = retrievedIds.filter(id => relevantSet.has(id)).length;
  return hits / retrievedIds.length;
}

/** Context recall: fraction of relevant chunks that were retrieved */
function contextRecall(retrievedIds, relevantIds) {
  if (!relevantIds.length) return 0;
  const relevantSet = new Set(relevantIds);
  const hits = retrievedIds.filter(id => relevantSet.has(id)).length;
  return hits / relevantIds.length;
}

function aggregateRetrievalMetrics(evalResults, k = 5) {
  const total = evalResults.length;
  if (!total) {
    return {
      totalQueries: 0,
      hitRate: 0,
      mrr: 0,
      precisionAtK: 0,
      recallAtK: 0,
      ndcgAtK: 0,
      contextPrecision: 0,
      contextRecall: 0
    };
  }

  let sumP = 0;
  let sumR = 0;
  let sumNdcg = 0;
  let sumCtxP = 0;
  let sumCtxR = 0;

  evalResults.forEach(r => {
    const retrieved = r.retrievedIds || r.retrievedFiles || [];
    const relevant = r.relevantIds || (r.expectedFile ? [r.expectedFile] : []);

    sumP += precisionAtK(retrieved, relevant, k);
    sumR += recallAtK(retrieved, relevant, k);
    sumNdcg += ndcgAtK(retrieved, relevant, k);
    sumCtxP += contextPrecision(retrieved, relevant);
    sumCtxR += contextRecall(retrieved, relevant);
  });

  const hr = hitRate(evalResults, r => r.matchFound);
  const mrrScore = mrr(evalResults, r => r.firstRelevantRank || 0);

  return {
    totalQueries: total,
    hitRate: hr,
    mrr: mrrScore,
    precisionAtK: sumP / total,
    recallAtK: sumR / total,
    ndcgAtK: sumNdcg / total,
    contextPrecision: sumCtxP / total,
    contextRecall: sumCtxR / total,
    k
  };
}

function formatEvaluationReport(metrics, details = []) {
  return {
    summary: {
      hitRate: `${(metrics.hitRate * 100).toFixed(1)}%`,
      mrr: metrics.mrr.toFixed(3),
      [`precision@${metrics.k}`]: `${(metrics.precisionAtK * 100).toFixed(1)}%`,
      [`recall@${metrics.k}`]: `${(metrics.recallAtK * 100).toFixed(1)}%`,
      [`ndcg@${metrics.k}`]: metrics.ndcgAtK.toFixed(3),
      contextPrecision: `${(metrics.contextPrecision * 100).toFixed(1)}%`,
      contextRecall: `${(metrics.contextRecall * 100).toFixed(1)}%`
    },
    metrics,
    details,
    generatedAt: new Date().toISOString()
  };
}

module.exports = {
  precisionAtK,
  recallAtK,
  hitRate,
  mrr,
  ndcgAtK,
  contextPrecision,
  contextRecall,
  aggregateRetrievalMetrics,
  formatEvaluationReport
};
