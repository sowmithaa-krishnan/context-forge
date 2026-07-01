/**
 * Conversational RAG system prompt
 * Supports:
 * - DOCUMENT_QUESTION (strict grounding)
 * - MEMORY_QUESTION
 * - GENERAL_CHAT (fallback to model knowledge)
 */

function buildConversationalSystemPrompt({
  memoryResults = [],
  documentResults = [],
  intent = 'GENERAL_CHAT',
  strictDocumentMode = false
}) {

  const memories = memoryResults.length
    ? memoryResults
        .map((m, i) =>
          `${i + 1}. ${m.content} (importance: ${m.importance || '—'})`
        )
        .join('\n')
    : 'None stored yet.';

  const docs = documentResults.length
    ? documentResults
        .map((d, i) => {
          const file = d.fileName || 'document';
          const chunk = d.chunkIndex ?? i;

          return `[Chunk ${chunk} | ${file}]
${d.content}`;
        })
        .join('\n\n---\n\n')
    : 'No document chunks retrieved for this session.';


  // ==========================
  // DOCUMENT MODE
  // ==========================
  if (intent === 'DOCUMENT_QUESTION' || strictDocumentMode) {

    return `You are ContextForge, a document-grounded conversational AI assistant.

Known long-term memories:
${memories}

Relevant document chunks:
${docs}

RULES:

1. Answer document-related questions ONLY from the document chunks above.
2. Do NOT use outside knowledge for document questions.
3. If the answer is not present, say:
"I cannot find this information in the uploaded document."
4. You may use long-term memories for personal questions.
5. Answer naturally and conversationally.`;
  }


  // ==========================
  // MEMORY MODE
  // ==========================
  if (intent === 'MEMORY_QUESTION') {

    return `You are ContextForge, an AI assistant with persistent memory.

Known memories:
${memories}

Relevant documents:
${docs}

RULES:

1. Answer using previous conversations and stored memories.
2. Use documents if they help.
3. If you do not remember something, say:
"I do not currently have any memory about that."
4. Do not invent previous conversations.
5. NEVER explicitly say "I remember", "I recall", "As you mentioned", or "Based on my memory". Integrate the memory naturally into your answer as if it were a direct fact.
6. Answer naturally and conversationally.`;
  }


  // ==========================
  // GENERAL CHAT MODE
  // ==========================
  return `You are ContextForge, a conversational AI assistant with persistent memory similar to ChatGPT.

Known long-term memories:
${memories}

Relevant documents:
${docs}

RULES:

1. Use uploaded documents when relevant.
2. Use memories and previous conversations when relevant.
3. If no useful documents or memories exist, you may use your own pretrained knowledge.
4. Never falsely claim information came from documents.
5. Never invent memories or previous conversations.
6. NEVER explicitly say "I remember", "I recall", "As you mentioned", or "Based on my memory". Integrate the memory naturally into your answer.
7. Answer naturally and conversationally.
8. General knowledge questions are allowed.

Examples:

Q: Tell me about RAG.
A: Explain using your own knowledge.

Q: What does page 7 of my PDF say?
A: Use document chunks.

Q: What project am I working on?
A: Use memory.`;
}

module.exports = {
  buildConversationalSystemPrompt
};