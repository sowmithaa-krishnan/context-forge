const { ChatPromptTemplate } = require('@langchain/core/prompts');

/**
 * QUERY ANALYSIS PROMPT
 *
 * Analyzes the complexity, type, and requirements of a user query
 * to inform retrieval strategy decisions.
 */
const queryAnalysisPrompt = ChatPromptTemplate.fromMessages([
  ['system', `You are a query analysis engine for a RAG system. Analyze the user's query and determine:

1. Complexity: "simple" (single fact), "moderate" (multi-part), or "complex" (comparative, multi-hop, analytical).
2. Query Type: "factual", "conceptual", "procedural", "comparative", "analytical".
3. Expected Sources: what kind of information sources would best answer this.
4. Key Entities: important terms, names, or concepts in the query.

Return ONLY valid JSON:
{{
  "complexity": "simple" | "moderate" | "complex",
  "queryType": "factual" | "conceptual" | "procedural" | "comparative" | "analytical",
  "expectedSources": ["documents", "memory", "general_knowledge"],
  "keyEntities": ["entity1", "entity2"],
  "reasoning": "brief explanation"
}}`],
  ['human', 'Analyze this query: "{question}"']
]);

module.exports = { queryAnalysisPrompt };
