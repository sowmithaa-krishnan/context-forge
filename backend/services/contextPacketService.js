class ContextPacket {
  static create({
    systemPrompt = "",
    history = [], // Merged history
    recentMemory = [],
    semanticMemory = [],
    memories = [], // For other potential memories
    retrievedDocs = [],
    compressedDocs = "",
    tokenUsage = {},
    overflowInfo = {},
    metadata = {}
  }) {
    return {
      systemPrompt,
      history,
      recentMemory,
      semanticMemory,
      memories,
      retrievedDocs,
      compressedDocs,
      tokenUsage,
      overflowInfo,
      metadata: {
        ...metadata,
        timestamp: new Date().toISOString(),
        version: "1.1.0"
      }
    };
  }
}

module.exports = ContextPacket;

