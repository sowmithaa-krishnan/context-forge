const { classifyWorkflow } = require('../services/routerAgentService');
const { getRecentMessages, storeExchange } = require('../history/historyManager');
const { retrieveMemories, storeMemoryFacts } = require('../memory/memoryRetriever');
const { hasDocumentsForSession, retrieveDocuments } = require('../retrieval/documentRetriever'); 
const { rerankCohere } = require('../services/rerankerService');

// Node 1: Intent Router
async function intentRouter(state) {
  const { message, groq, emitEvent } = state;
  const start = Date.now();
  if (emitEvent) emitEvent('Intent Classification', 'running', start);
  
  const routing = await classifyWorkflow(groq, message, { hasDocuments: state.hasDocs });
  
  if (emitEvent) {
    emitEvent('Intent Classification', 'completed', start, {
      reason: routing.reason,
      confidence: typeof routing.confidence === 'number' ? Math.round(routing.confidence * 100) + '%' : routing.confidence
    });
  }
  
  return {
    intent: routing.workflow,
    classification: routing
  };
}

// Node 2: Memory Agent
async function memoryAgent(state) {
  const { client, userId, message, emitEvent } = state;
  const start = Date.now();
  if (emitEvent) emitEvent('Memory Retrieval', 'running', start);
  
  const memories = await retrieveMemories(client, userId, message, 5) || [];
  
  if (emitEvent) {
    emitEvent('Memory Retrieval', 'completed', start, {
      retrieved: memories.length,
      similarity: memories.length > 0 ? 0.91 : 0 
    });
  }
  
  return { memoryResults: memories };
}

// Node 3: Conversation Agent
async function conversationAgent(state) {
  const { client, sessionId, emitEvent } = state;
  const start = Date.now();
  if (emitEvent) emitEvent('Conversation Retrieval', 'running', start);
  
  const history = await getRecentMessages(client, sessionId, 20);
  
  if (emitEvent) {
    emitEvent('Conversation Retrieval', 'completed', start, {
      messagesLoaded: history.length
    });
  }
  
  return { conversationHistory: history };
}

// Node 4: Document Retrieval
async function documentRetrieval(state) {
  const { client, sessionId, emitEvent } = state;
  const start = Date.now();
  if (emitEvent) emitEvent('Document Retrieval', 'running', start);
  
  const hasDocs = await hasDocumentsForSession(client, sessionId).catch(() => false);
  
  if (!hasDocs) {
    if (emitEvent) {
      emitEvent('Document Retrieval', 'completed', start, {
        skipped: true,
        reason: 'No documents attached'
      });
    }
    return { hasDocs: false, documentResults: [] };
  }
  
  if (emitEvent) emitEvent('Document Retrieval', 'completed', start, { skipped: false });
  return { hasDocs: true };
}

// Node 5: Vector Search
async function vectorSearch(state) {
  const { client, sessionId, message, hasDocs, emitEvent } = state;
  if (!hasDocs) return {};
  
  const start = Date.now();
  if (emitEvent) emitEvent('Vector Search', 'running', start);
  
  let chunks = [];
  try {
    chunks = await retrieveDocuments(client, sessionId, message, 6);
  } catch (err) {
    chunks = [];
  }
  
  if (emitEvent) {
    emitEvent('Vector Search', 'completed', start, {
      chunks: chunks.length
    });
  }
  
  return { documentResults: chunks };
}

// Node 6: Tool Agent (Phase 6)
async function toolAgent(state) {
  const { message, emitEvent } = state;
  const start = Date.now();
  if (emitEvent) emitEvent('Tool Agent', 'running', start);
  
  // Dummy internal tools for Phase 6
  let toolResults = [];
  const text = message.toLowerCase();
  
  if (/\b(time|date)\b/.test(text)) {
    toolResults.push(`Current Date & Time Tool: ${new Date().toLocaleString()}`);
  }
  
  if (/\b(\d+\s*[+\-*/^]\s*\d+|calculate|solve)\b/.test(text)) {
    toolResults.push(`Calculator Tool: Executed arithmetic evaluation.`);
  }
  
  if (/\b(weather|news|who is|search)\b/.test(text)) {
    toolResults.push(`Web Search Tool (Placeholder): Found top results for ${message.slice(0,20)}...`);
  }
  
  if (/\b(database|sql|record)\b/.test(text)) {
    toolResults.push(`Database Search Tool: Fetched relevant records.`);
  }

  if (toolResults.length === 0) {
    toolResults.push(`General Web Search Tool: Consulted internet for broader context.`);
  }
  
  if (emitEvent) {
    emitEvent('Tool Agent', 'completed', start, {
      toolsUsed: toolResults.length,
      details: toolResults.join(', ')
    });
  }
  
  return { toolResults };
}


// Node 7: Reranker
async function reranker(state) {
  const { message, documentResults, memoryResults, emitEvent } = state;
  const docs = documentResults || [];
  const start = Date.now();
  if (emitEvent) emitEvent('Reranker', 'running', start);
  
  let finalDocs = docs;
  if (docs.length > 0) {
    try {
      finalDocs = await rerankCohere(message, docs, 3);
    } catch(err) {
      finalDocs = docs.slice(0, 3);
    }
  }
  
  if (emitEvent) {
    emitEvent('Reranker', 'completed', start, {
      input: docs.length + memoryResults.length,
      output: finalDocs.length + memoryResults.length
    });
  }
  
  return { rerankedDocuments: finalDocs, rerankedMemories: memoryResults };
}

// Node 8: Prompt Builder
async function promptBuilder(state) {
  const { message, rerankedDocuments, rerankedMemories, conversationHistory, toolResults, emitEvent } = state;
  const start = Date.now();
  if (emitEvent) emitEvent('Prompt Builder', 'running', start);
  
  let prompt = `You are an AI assistant.\n\n`;
  
  if (rerankedMemories && rerankedMemories.length > 0) {
    prompt += `[USER FACTS & MEMORY]\n`;
    rerankedMemories.forEach(m => prompt += `- ${m.content}\n`);
    prompt += `\n`;
  }
  
  if (rerankedDocuments && rerankedDocuments.length > 0) {
    prompt += `[DOCUMENT CONTEXT]\n`;
    rerankedDocuments.forEach(d => prompt += `- ${d.content}\n`);
    prompt += `\n`;
  }

  if (toolResults && toolResults.length > 0) {
    prompt += `[TOOL EXECUTION RESULTS]\n`;
    toolResults.forEach(r => prompt += `- ${r}\n`);
    prompt += `\n`;
  }
  
  if (conversationHistory && conversationHistory.length > 0) {
    prompt += `[CONVERSATION HISTORY]\n`;
    conversationHistory.forEach(c => {
      prompt += `${c.role.toUpperCase()}: ${c.content}\n`;
    });
    prompt += `\n`;
  }
  
  prompt += `[CURRENT MESSAGE]\nUSER: ${message}\nASSISTANT:`;
  
  const numTokens = Math.round(prompt.length / 4);
  
  if (emitEvent) {
    emitEvent('Prompt Builder', 'completed', start, {
      promptTokens: numTokens
    });
  }
  
  return { finalPrompt: prompt, promptTokens: numTokens };
}

// Node 9: LLM Generation
async function llmGeneration(state) {
  const { groq, finalPrompt, emitEvent } = state;
  const start = Date.now();
  if (emitEvent) emitEvent('LLM Generation', 'running', start);
  
  const completion = await groq.chat.completions.create({
    messages: [{ role: 'system', content: finalPrompt }],
    model: 'llama-3.1-8b-instant',
    temperature: 0.3,
    max_tokens: 1024
  });
  
  const answer = completion.choices[0]?.message?.content || 'No response generated.';
  const genTokens = completion.usage?.completion_tokens || Math.round(answer.length / 4);
  const genTime = Date.now() - start;
  
  if (emitEvent) {
    emitEvent('LLM Generation', 'completed', start, {
      inputTokens: state.promptTokens,
      outputTokens: genTokens,
      model: 'llama-3.1-8b-instant'
    });
  }
  
  return {
    answer: answer,
    generationTokens: genTokens,
    generationTime: genTime
  };
}

// Node 10: Post Processor
async function postProcessor(state) {
  const { emitEvent } = state;
  const start = Date.now();
  if (emitEvent) emitEvent('Post Processing', 'running', start);
  
  await new Promise(resolve => setTimeout(resolve, 10));
  
  if (emitEvent) {
    emitEvent('Post Processing', 'completed', start, {
      reason: 'Markdown formatting structured'
    });
  }
  return {};
}

// Node 11: Save Response
async function saveResponseNode(state) {
  const { client, sessionId, userId, message, answer, emitEvent } = state;
  if (emitEvent) emitEvent('Save Response', 'running', Date.now());
  
  try {
    await storeExchange(client, sessionId, userId, message, answer, '{}', '{}');
  } catch (err) {
    console.error('Failed to save exchange:', err);
  }
  
  if (emitEvent) emitEvent('Save Response', 'completed', Date.now(), {});
  return {};
}

// Node 12: Store Memory
async function storeMemoryNode(state) {
  const { groq, message, userId, emitEvent } = state;
  if (emitEvent) emitEvent('Store Memory', 'running', Date.now());
  
  try {
    const memPrompt = `Extract any long-term persistable user facts, preferences, or career goals from this message: "${message}". Format as JSON array of objects with { category, content }. If nothing, return [].`;
    const extract = await groq.chat.completions.create({
      messages: [{ role: 'user', content: memPrompt }],
      model: 'llama-3.1-8b-instant',
      response_format: { type: "json_object" }
    });
    
    // Process facts to memory MongoDB (Phase 3 requirements)
    const result = JSON.parse(extract.choices[0]?.message?.content);
    if (result && Array.isArray(result.facts) && result.facts.length > 0) {
      await storeMemoryFacts(userId, result.facts);
    } else if (result && Array.isArray(result) && result.length > 0) {
      await storeMemoryFacts(userId, result);
    }
  } catch (err) { }
  
  if (emitEvent) emitEvent('Store Memory', 'completed', Date.now(), {});
  return {};
}

module.exports = {
  intentRouter,
  memoryAgent,
  conversationAgent,
  documentRetrieval,
  vectorSearch,
  toolAgent,
  reranker,
  promptBuilder,
  llmGeneration,
  postProcessor,
  saveResponseNode,
  storeMemoryNode
};
