/**
 * ROUTER AGENT
 *
 * Analyzes user query and routes to a single workflow.
 * NEVER answers the question — classification only.
 */
const { BaseAgent } = require('./BaseAgent');
const { classifyWorkflow } = require('../services/routerAgentService');
const { resolveRetrievalPlan } = require('../services/decisionEngine');
const { hasDocumentsForSession } = require('../retrieval/documentRetriever');

class RouterAgent extends BaseAgent {
  constructor() {
    super('Router Agent', 'Workflow Classifier');
  }

  async run(state) {
    const { message, groq, client, sessionId, rewrittenQuery, emitEvent } = state;
    const query = rewrittenQuery || message || '';

    let hasDocuments = state.hasDocs;
    if (hasDocuments == null && client && sessionId) {
      try {
        hasDocuments = await hasDocumentsForSession(client, sessionId);
      } catch {
        hasDocuments = false;
      }
    }

    const routing = await classifyWorkflow(groq, query, { hasDocuments });

    const intentMap = {
      general: 'GENERAL',
      programming: 'PROGRAMMING',
      document: 'DOCUMENT',
      search: 'SEARCH',
      memory: 'MEMORY',
      reasoning: 'REASONING',
      math: 'MATH'
    };

    const classification = {
      intent: intentMap[routing.workflow] || 'GENERAL',
      confidence: routing.confidence,
      reason: routing.reason,
      selectedWorkflow: routing.workflow,
      workflow: routing.workflow,
      routingMethod: routing.method,
      applicableWorkflows: routing.applicable || []
    };

    const retrievalPlan = resolveRetrievalPlan(
      {
        ...classification,
        intent: classification.intent === 'DOCUMENT' ? 'DOCUMENT_QUESTION'
          : classification.intent === 'MEMORY' ? 'MEMORY_QUESTION'
          : classification.intent === 'GENERAL' ? 'GREETING'
          : 'SMALL_TALK',
        forceMemoryRetrieval: routing.workflow === 'memory'
      },
      query
    );

    if (routing.workflow === 'document') {
      retrievalPlan.enableDocumentRetrieval = true;
      retrievalPlan.enableMemoryRetrieval = false;
    } else if (routing.workflow === 'memory') {
      retrievalPlan.enableMemoryRetrieval = true;
      retrievalPlan.enableDocumentRetrieval = false;
    } else if (['general', 'programming', 'search', 'reasoning', 'math'].includes(routing.workflow)) {
      retrievalPlan.enableDocumentRetrieval = false;
      retrievalPlan.enableMemoryRetrieval = routing.workflow === 'memory';
    }

    if (emitEvent) {
      emitEvent('Router Agent', 'completed', Date.now(), {
        workflow: routing.workflow,
        confidence: routing.confidence,
        reason: routing.reason,
        method: routing.method,
        applicable: routing.applicable
      });
    }

    console.log(`🧭 ROUTER AGENT: workflow=${routing.workflow} (${Math.round(routing.confidence * 100)}%) | ${routing.reason}`);

    return {
      classification,
      intent: classification.intent,
      intentConfidence: routing.confidence,
      selectedWorkflow: routing.workflow,
      selectedRoute: routing.workflow,
      retrievalPlan,
      hasDocs: hasDocuments,
      strictDocumentMode: routing.workflow === 'document',
      workflowMetadata: {
        routerWorkflow: routing.workflow,
        routerReason: routing.reason,
        routerMethod: routing.method,
        applicableWorkflows: routing.applicable || []
      },
      tracking: {
        workflow: routing.workflow,
        confidence: routing.confidence,
        method: routing.method
      }
    };
  }
}

module.exports = { RouterAgent };
