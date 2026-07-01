/**
 * TOKEN BUDGET MANAGER
 * 
 * Configurable Model Limits and stage-based budget enforcement.
 */

const { buildConversationalSystemPrompt } = require('../prompts/chatPrompt');
const { buildContextMessages } = require('./contextBuilder');

const MODEL_LIMITS = {
  groq: 8000,
  openai: 16000,
  default: 4000
};

const INTENT_ALLOCATION = {
  DOCUMENT_QUESTION: { memory: 0.10, retrieval: 0.70, history: 0.20 },
  DOCUMENT_QA: { memory: 0.10, retrieval: 0.70, history: 0.20 },
  MEMORY_QUESTION: { memory: 0.60, retrieval: 0.10, history: 0.30 },
  GENERAL_CHAT: { memory: 0.25, retrieval: 0.25, history: 0.50 }
};

class TokenBudget {
  constructor(model = 'groq', customLimit = null) {
    // Handle case where first arg might be a number (from legacy tests)
    if (typeof model === 'number') {
      this.modelLimit = model;
    } else {
      this.modelLimit = customLimit || MODEL_LIMITS[model] || MODEL_LIMITS.default;
    }
    this.remainingBudget = this.modelLimit;
    this.allocations = {
      system: 0,
      history: 0,
      memory: 0,
      documents: 0,
      query: 0
    };
    this.overflowInfo = {
      detected: false,
      amount: 0,
      actions: []
    };
  }

  /**
   * Reserving tokens in exact order: System -> History -> Memory -> Documents -> Query
   */
  reserve(type, requestedTokens) {
    const amount = Math.min(requestedTokens, this.remainingBudget);
    this.allocations[type] = amount;
    this.remainingBudget -= amount;
    return amount;
  }

  /**
   * PRODUCTION-GRADE ENFORCEMENT ENGINE
   * Resolves context overflow using prioritized mitigation strategies.
   */
  async enforceBudget(params, compressionService) {
    let { systemPrompt, history, memories, documents, queryText, intent, strictDocumentMode } = params;
    
    intent = (intent || 'GENERAL_CHAT').toUpperCase();
    if (strictDocumentMode) intent = 'DOCUMENT_QUESTION';
    const allocation = INTENT_ALLOCATION[intent] || INTENT_ALLOCATION.GENERAL_CHAT;
    
    // 1. Initial Accounting
    let usage = this.calculateFullUsage(systemPrompt, history, memories, documents, queryText);
    const originalTokens = usage.totalTokens;
    const originalDocCount = documents.length;
    
    if (usage.totalTokens > this.modelLimit) {
      this.overflowInfo.detected = true;
      this.overflowInfo.amount = usage.totalTokens - this.modelLimit;
      
      // Calculate token allocation limits based on remaining budget after system & query
      const reservedTokens = usage.systemTokens + usage.queryTokens;
      const remainingBudget = Math.max(0, this.modelLimit - reservedTokens);
      
      const memoryBudget = Math.floor(remainingBudget * allocation.memory);
      const retrievalBudget = Math.floor(remainingBudget * allocation.retrieval);
      const historyBudget = Math.floor(remainingBudget * allocation.history);
      
      // STEP 1: Trim low-priority chunks first (from the end of documents)
      let docTokens = documents.reduce((sum, d) => sum + TokenBudget.estimateTokens(typeof d === 'string' ? d : d.content), 0);
      if (docTokens > retrievalBudget && documents.length > 0) {
        const fitted = [];
        let currentTokens = 0;
        for (const doc of documents) {
          const tokens = TokenBudget.estimateTokens(typeof doc === 'string' ? doc : doc.content);
          if (currentTokens + tokens <= retrievalBudget) {
            fitted.push(doc);
            currentTokens += tokens;
          } else {
            break;
          }
        }
        documents = fitted;
        this.overflowInfo.actions.push("Documents Truncated");
      }
      
      // STEP 2: Compress Documents if we are still overflowing and compression is available
      usage = this.calculateFullUsage(systemPrompt, history, memories, documents, queryText);
      if (usage.totalTokens > this.modelLimit && documents.length > 0 && compressionService) {
        const result = await compressionService.compressContext(documents, queryText, this);
        documents = result.compressedDocs && result.compressedDocs.length > 0
          ? result.compressedDocs
          : documents;
        this.overflowInfo.actions.push("Documents Compressed");
      }
      
      // STEP 3: Preserve important memories (sort and keep top within memoryBudget)
      usage = this.calculateFullUsage(systemPrompt, history, memories, documents, queryText);
      let memTokens = memories.reduce((sum, m) => sum + TokenBudget.estimateTokens(typeof m === 'string' ? m : m.content), 0);
      if (memTokens > memoryBudget && memories.length > 0) {
        memories = this.pruneMemories(memories, memoryBudget);
        this.overflowInfo.actions.push("Memories Pruned");
      }
      
      // STEP 4: Trim history (drop from the beginning of the array - older conversation history)
      usage = this.calculateFullUsage(systemPrompt, history, memories, documents, queryText);
      let histTokens = history.reduce((sum, m) => sum + TokenBudget.estimateTokens(m.content), 0);
      if (histTokens > historyBudget && history.length > 0) {
        const reversed = [...history].reverse();
        const selected = [];
        let currentHistTokens = 0;
        for (const msg of reversed) {
          const tokens = TokenBudget.estimateTokens(msg.content);
          if (currentHistTokens + tokens <= historyBudget) {
            selected.push(msg);
            currentHistTokens += tokens;
          }
        }
        history = selected.reverse();
        this.overflowInfo.actions.push("History Trimmed");
      }
      
      // Final emergency truncation to fit modelLimit no matter what
      usage = this.calculateFullUsage(systemPrompt, history, memories, documents, queryText);
      if (usage.totalTokens > this.modelLimit && documents.length > 0) {
        documents = this.truncateToFit(documents, this.modelLimit - (usage.totalTokens - usage.documentTokens));
        this.overflowInfo.actions.push("Documents Truncated");
      }
    }
    
    // Recalculate usage after all modifications
    usage = this.calculateFullUsage(systemPrompt, history, memories, documents, queryText);
    
    // Build final messages using standard builders
    const formattedSystemPrompt = buildConversationalSystemPrompt({
      memoryResults: memories,
      documentResults: documents,
      intent,
      strictDocumentMode
    });
    
    const finalMessages = buildContextMessages({
      systemPrompt: formattedSystemPrompt,
      recentHistory: history,
      memoryResults: memories,
      documentResults: documents,
      userQuestion: queryText,
      strictDocumentMode
    });
    
    const droppedChunksCount = originalDocCount - documents.length;
    
    // Detailed logs:
    console.log(`\n[TokenBudget]`);
    console.log(`Total Tokens: ${usage.totalTokens}`);
    console.log(`Memory Tokens: ${usage.memoryTokens}`);
    console.log(`Retrieval Tokens: ${usage.documentTokens}`);
    console.log(`History Tokens: ${usage.historyTokens}`);
    console.log(`Overflow: ${this.overflowInfo.detected}`);
    console.log(`Dropped Chunks: ${droppedChunksCount}`);
    
    return {
      adjustedHistory: history,
      adjustedMemories: memories,
      adjustedDocuments: documents,
      usage: {
        ...usage,
        originalTokens
      },
      overflow: this.overflowInfo,
      
      // Phase 1 requested output format:
      finalMessages,
      selectedMemories: memories,
      selectedChunks: documents,
      tokenUsage: {
        totalTokens: usage.totalTokens,
        memoryTokens: usage.memoryTokens,
        retrievalTokens: usage.documentTokens,
        historyTokens: usage.historyTokens
      },
      overflowDetected: this.overflowInfo.detected
    };
  }

  calculateFullUsage(system, history, memories, docs, query) {
    const systemTokens = TokenBudget.estimateTokens(system);
    const historyTokens = history.reduce((sum, m) => sum + TokenBudget.estimateTokens(m.content), 0);
    const memoryTokens = memories.reduce((sum, m) => sum + TokenBudget.estimateTokens(typeof m === 'string' ? m : m.content), 0);
    const documentTokens = docs.reduce((sum, d) => sum + TokenBudget.estimateTokens(typeof d === 'string' ? d : d.content), 0);
    const queryTokens = TokenBudget.estimateTokens(query);

    return {
      systemTokens,
      historyTokens,
      memoryTokens,
      documentTokens,
      queryTokens,
      totalTokens: systemTokens + historyTokens + memoryTokens + documentTokens + queryTokens
    };
  }

  pruneMemories(memories, allowedBudget = null) {
    const scored = memories.map(m => {
      const score = m.priorityScore !== undefined 
        ? m.priorityScore 
        : (m.importance || 1) * (m.decay || 1) * (m.relevance || 1);
      return { ...m, effectiveScore: score };
    });
    
    scored.sort((a, b) => b.effectiveScore - a.effectiveScore);
    
    if (allowedBudget === null) {
      return scored.slice(0, Math.ceil(memories.length / 2));
    }
    
    const fitted = [];
    let currentTokens = 0;
    for (const m of scored) {
      const tokens = TokenBudget.estimateTokens(typeof m === 'string' ? m : m.content);
      if (currentTokens + tokens <= allowedBudget) {
        fitted.push(m);
        currentTokens += tokens;
      }
    }
    
    if (fitted.length === 0 && scored.length > 0) {
      fitted.push(scored[0]);
    }
    
    return fitted;
  }

  truncateToFit(docs, allowedTokens) {
    let currentTokens = 0;
    const fitted = [];
    for (const doc of docs) {
      const isString = typeof doc === 'string';
      const content = isString ? doc : doc.content;
      const tokens = TokenBudget.estimateTokens(content);
      if (currentTokens + tokens <= allowedTokens) {
        fitted.push(doc);
        currentTokens += tokens;
      } else {
        const remaining = allowedTokens - currentTokens;
        if (remaining > 10) {
          const truncatedContent = content.substring(0, remaining * 4);
          fitted.push(isString ? truncatedContent : { ...doc, content: truncatedContent });
        }
        break;
      }
    }
    return fitted;
  }

  getRemaining() {
    return this.remainingBudget;
  }

  getAllocations() {
    return {
      ...this.allocations,
      modelLimit: this.modelLimit,
      remaining: this.remainingBudget
    };
  }

  static estimateTokens(text) {
    if (!text) return 0;
    return Math.max(1, Math.ceil(text.length / 4));
  }
}

module.exports = TokenBudget;
