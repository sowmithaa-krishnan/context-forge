/**
 * PROMPT BUILDER - PHASE 5: CONTEXT PACKET INTEGRATION
 * Constructs the final prompt while strictly respecting the token budget.
 */
console.log("✅ promptBuilderService.js called");
function buildPrompt(packet) {
  const {
    systemPrompt,
    history,
    recentMemory,
    semanticMemory,
    memories,
    compressedDocs,
    metadata
  } = packet;

  console.log(`🏗️  BUILDING PROMPT: Semantic Recall Enabled`);

  const messages = [
    {
      role: "system",
      content: systemPrompt
    }
  ];

  // 1. Add Semantic Memories (Requirement)
  if (semanticMemory && semanticMemory.length > 0) {
    const memoryText = semanticMemory
      .map(m => `[${new Date(m.timestamp).toLocaleDateString()}] ${m.role}: ${m.content}`)
      .join("\n");

    messages.push({
      role: "system",
      content: `### [SEMANTIC MEMORY] ###\nThe following are excerpts from earlier in the conversation that are semantically relevant to the current user query:\n\n${memoryText}`
    });
  }

  // 2. Add Documents (CRITICAL: Authoritative grounding source)
  const docsToUse = packet.retrievedDocs || [];
  if (docsToUse.length > 0) {
    const formattedDocs = docsToUse.map((doc, i) => {
      const fileName = doc.fileName || 'unknown';
      const chunkIndex = (doc.chunkIndex !== undefined && doc.chunkIndex !== null) ? doc.chunkIndex : 'N/A';
      const content = doc.content || '';
      return [
        `[DOCUMENT ${i + 1}] — SOURCE VERIFIED`,
        `File: ${fileName}`,
        `Chunk: ${chunkIndex}`,
        `Content:`,
        content
      ].join('\n');
    }).join('\n\n---\n\n');

    messages.push({
      role: "system",
      content: [
        "================ DOCUMENT CONTEXT START ================",
        "INSTRUCTION: The following documents are your ONLY authoritative source.",
        "You MUST NOT use any information outside of these documents.",
        "",
        formattedDocs,
        "",
        "================ DOCUMENT CONTEXT END ================"
      ].join('\n')
    });
  } else if (compressedDocs) {
    // Fallback for session recovery or legacy packets
    messages.push({
      role: "system",
      content: [
        "================ DOCUMENT CONTEXT START ================",
        "INSTRUCTION: The following is your ONLY authoritative source.",
        "",
        compressedDocs,
        "",
        "================ DOCUMENT CONTEXT END ================"
      ].join('\n')
    });
  }

  // 3. Add Recent Conversation History
  if (history && history.length > 0) {
    messages.push({
      role: "system",
      content: `### [CURRENT CONVERSATION] ###\nThe following is the recent sequence of messages in this session:`
    });
    messages.push(...history.map(m => ({
      role: m.role === 'user' ? 'user' : 'assistant',
      content: m.content
    })));
  }

  // 4. Add current query (last message)
  if (metadata?.query) {
    messages.push({
      role: "user",
      content: metadata.query
    });
  }

  return messages;
}

module.exports = { buildPrompt };

