/**
 * RESPONSE EVALUATOR SERVICE
 * Uses an LLM (as-a-judge) to evaluate the quality of the generated RAG response.
 */

async function evaluateResponse(groq, query, retrievedContext, generatedAnswer) {
  const contextText = Array.isArray(retrievedContext) 
    ? retrievedContext.map(c => typeof c === 'string' ? c : c.content).join('\n---\n') 
    : retrievedContext;

  const evaluationPrompt = `You are an expert RAG (Retrieval-Augmented Generation) evaluator.
Your task is to analyze the quality of an AI-generated answer based on the user's query and the provided context.

USER QUERY: "${query}"

RETRIEVED CONTEXT:
${contextText}

GENERATED ANSWER:
${generatedAnswer}

EVALUATION CRITERIA:
1. Relevance (1-10): How well does the answer address the user's specific question?
2. Faithfulness (1-10): Is the answer derived ONLY from the provided context? Are there any claims made that aren't in the context?
3. Context Utilization (1-10): How much of the retrieved context was used to build this answer?
4. Hallucination Risk: Rate as "LOW", "MEDIUM", or "HIGH". Hallucination means the model is stating facts not found in the context.

Respond ONLY with a JSON object in this format:
{
  "relevanceScore": number,
  "faithfulnessScore": number,
  "contextUtilizationScore": number,
  "hallucinationRisk": "LOW" | "MEDIUM" | "HIGH",
  "reasoning": "string explaining the scores"
}`;

  try {
    const completion = await groq.chat.completions.create({
      model: "llama-3.3-70b-versatile",
      messages: [
        { role: "system", content: "You are a precise evaluation engine. Return JSON only." },
        { role: "user", content: evaluationPrompt }
      ],
      response_format: { type: "json_object" },
      temperature: 0.1,
    });

    const evaluation = JSON.parse(completion.choices[0].message.content);
    console.log(`⚖️  RESPONSE EVALUATION COMPLETE: Relevance=${evaluation.relevanceScore}, Risk=${evaluation.hallucinationRisk}`);
    return evaluation;
  } catch (err) {
    console.error("❌ EVALUATOR ERROR:", err);
    return {
      relevanceScore: 0,
      faithfulnessScore: 0,
      contextUtilizationScore: 0,
      hallucinationRisk: "UNKNOWN",
      reasoning: "Error during evaluation: " + err.message
    };
  }
}

module.exports = { evaluateResponse };
