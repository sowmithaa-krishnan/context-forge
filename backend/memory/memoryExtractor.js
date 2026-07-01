const { MEMORY_EXTRACTION_SYSTEM, buildMemoryExtractionPrompt } = require('../prompts/memoryPrompt');

/**
 * Run LLM extraction pass after each user-assistant exchange.
 * Returns raw fact strings (importance filtering applied later).
 */
async function extractMemoriesFromExchange(groq, userMessage, assistantMessage) {
  try {
    const completion = await groq.chat.completions.create({
      model: 'llama-3.3-70b-versatile',
      messages: [
        { role: 'system', content: MEMORY_EXTRACTION_SYSTEM },
        { role: 'user', content: buildMemoryExtractionPrompt(userMessage, assistantMessage) }
      ],
      response_format: { type: 'json_object' },
      temperature: 0
    });

    const raw = completion.choices[0]?.message?.content || '{}';
    const parsed = JSON.parse(raw);
    const facts = Array.isArray(parsed.facts) ? parsed.facts : [];

    console.log(`🧠 MEMORY EXTRACT: ${facts.length} raw facts from exchange`);
    return facts;
  } catch (err) {
    console.error('❌ Memory extraction failed:', err.message);
    return [];
  }
}

module.exports = { extractMemoriesFromExchange };
