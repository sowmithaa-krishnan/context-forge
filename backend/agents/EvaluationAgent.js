/**
 * EVALUATION AGENT
 * 
 * Responsible for:
 * - Confidence Scoring
 * - Answer Validation
 * - Quality Checks
 */
const { BaseAgent } = require('./BaseAgent');
const { evaluatorNode } = require('../langgraph/nodes/evaluatorNode');
const { confidenceNode } = require('../langgraph/nodes/confidenceNode');

class EvaluationAgent extends BaseAgent {
  constructor() {
    super('Evaluation Agent', 'Quality Controller');
  }

  async run(state) {
    // Step 1: Evaluate Answer
    const evaluatorUpdates = await evaluatorNode(state);
    
    // Step 2: Final Confidence Scoring
    const confidenceUpdates = await confidenceNode({ ...state, ...evaluatorUpdates });

    return {
      ...evaluatorUpdates,
      ...confidenceUpdates,
      tracking: {
        verifiedConfidence: evaluatorUpdates.verifiedConfidence,
        hallucinationRisk: evaluatorUpdates.evaluation?.hallucination_risk
      }
    };
  }
}

module.exports = { EvaluationAgent };
