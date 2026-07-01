/**
 * EVALUATOR ROUTE
 *
 * POST /api/evaluate        — Runs batch evaluation against benchmarkDataset.json
 * GET  /api/evaluation/report — Returns the last saved evaluation report
 */

const express = require('express');
const {
  runEvaluation,
  runEvaluationFromDataset,
  getLastReport
} = require('../evaluation/evaluationService');

function createEvaluatorRouter(client) {
  const router = express.Router();

  /**
   * POST /api/evaluate
   * Body: { dataset?: Array, k?: number, retrievalMode?: string, topK?: number }
   *
   * If no dataset provided, uses backend/benchmarks/benchmarkDataset.json
   */
  router.post('/', async (req, res) => {
    try {
      const { dataset, k = 5, retrievalMode = 'hybrid', topK = 10 } = req.body || {};

      let report;
      if (dataset && Array.isArray(dataset) && dataset.length > 0) {
        report = await runEvaluation(client, dataset, { k, retrievalMode, topK });
      } else {
        report = await runEvaluationFromDataset(client, { k, retrievalMode, topK });
      }

      res.json(report);
    } catch (err) {
      console.error('❌ Evaluation error:', err.message);
      res.status(500).json({ error: err.message });
    }
  });

  /**
   * GET /api/evaluation/report
   * Returns the most recent evaluation report (in-memory or from disk).
   */
  router.get('/report', async (req, res) => {
    const report = getLastReport();
    if (!report) {
      return res.status(404).json({
        error: 'No evaluation report found. Run POST /api/evaluate first.'
      });
    }

    const { getBenchmarkHistory } = require('../evaluation/benchmarkService');
    const history = await getBenchmarkHistory();

    res.json({
      ...report,
      history
    });
  });

  return router;
}

module.exports = { createEvaluatorRouter };
