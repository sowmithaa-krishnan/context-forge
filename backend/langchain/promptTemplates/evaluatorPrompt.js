const { ChatPromptTemplate } = require("@langchain/core/prompts");

/**
 * Feature 1: Answer Verification Layer
 * Evaluates the quality of an LLM-generated answer against the retrieved context.
 * Returns both short-form keys (relevance, faithfulness, context_utilization)
 * for the new verifiedConfidence calculation AND legacy keys (relevanceScore, etc.)
 * so the existing evaluation dashboard does not break.
 */
const evaluatorPrompt = ChatPromptTemplate.fromMessages([
  ["system", `You are a precise RAG evaluation engine. You MUST return valid JSON only — no markdown, no prose, no code fences.`],
  ["human", `You are an expert RAG (Retrieval-Augmented Generation) evaluator.
Analyze the quality of the AI-generated answer based on the user's query and retrieved context.

USER QUERY: "{query}"

RETRIEVED CONTEXT:
{context}

GENERATED ANSWER:
{generatedAnswer}

EVALUATION CRITERIA:
1. Relevance (0-10): How well does the answer address the user's specific question?
2. Faithfulness (0-10): Is the answer grounded ONLY in the retrieved context? Penalize claims not found in context.
3. Context Utilization (0-10): How thoroughly was the retrieved context used to build this answer?
4. Hallucination Risk: "LOW" (answer is grounded), "MEDIUM" (some unsupported claims), or "HIGH" (answer contradicts or ignores context).

Return ONLY a JSON object with these EXACT keys:
{{
  "relevance": <number 0-10>,
  "faithfulness": <number 0-10>,
  "context_utilization": <number 0-10>,
  "hallucination_risk": "LOW" | "MEDIUM" | "HIGH",
  "relevanceScore": <same as relevance>,
  "faithfulnessScore": <same as faithfulness>,
  "contextUtilizationScore": <same as context_utilization>,
  "hallucinationRisk": <same as hallucination_risk>,
  "reasoning": "One paragraph explaining the scores and any concerns."
}}`]
]);

module.exports = { evaluatorPrompt };
