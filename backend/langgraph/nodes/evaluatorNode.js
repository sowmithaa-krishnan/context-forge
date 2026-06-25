/**
 * NODE: Answer Verification (Evaluator Chain)
 */
const { createEvaluatorChain } = require('../../langchain/chains/evaluatorChain');

async function evaluatorNode(state) {
  const { message, finalChunks, answer, emitEvent } = state;
  const start = Date.now();
  if (emitEvent) emitEvent('Answer Verification', 'running', start);

  const evaluatorChain = createEvaluatorChain();
  const contextText = (finalChunks || []).map(c => c.content).join('\n---\n');
  let evaluation = null;
  let verifiedConfidence = 0;

  try {
    evaluation = await evaluatorChain.invoke({
      query: message,
      context: contextText || 'No document context retrieved.',
      generatedAnswer: answer || ''
    });
    const r = evaluation.relevance ?? evaluation.relevanceScore ?? 0;
    const f = evaluation.faithfulness ?? evaluation.faithfulnessScore ?? 0;
    const c = evaluation.context_utilization ?? evaluation.contextUtilizationScore ?? 0;
    verifiedConfidence = Math.round(((r + f + c) / 3) * 10);
  } catch (err) {
    console.error('❌ Evaluator node failed:', err.message);
    evaluation = {
      relevance: 0, faithfulness: 0, context_utilization: 0,
      relevanceScore: 0, faithfulnessScore: 0, contextUtilizationScore: 0,
      hallucination_risk: 'UNKNOWN', hallucinationRisk: 'UNKNOWN',
      reasoning: 'Verification error: ' + err.message
    };
  }

  const duration = Date.now() - start;
  if (emitEvent) {
    emitEvent('Answer Verification', 'completed', start, {
      verifiedConfidence,
      hallucinationRisk: evaluation.hallucination_risk || evaluation.hallucinationRisk,
      relevance: evaluation.relevance ?? evaluation.relevanceScore,
      faithfulness: evaluation.faithfulness ?? evaluation.faithfulnessScore,
      contextUtilization: evaluation.context_utilization ?? evaluation.contextUtilizationScore,
      duration,
      lcComponent: 'RunnableSequence | ChatGroq | JsonOutputParser'
    });
  }

  return { evaluation, verifiedConfidence, verificationDuration: duration };
}

module.exports = { evaluatorNode };
