/**
 * RESPONSE AGENT
 * 
 * Responsible for:
 * - Final Response Generation
 * - Citation Formatting
 */
const { BaseAgent } = require('./BaseAgent');
const { promptBuilderNode } = require('../langgraph/nodes/promptBuilderNode');
const { responseGeneratorNode } = require('../langgraph/nodes/responseGeneratorNode');
const { sourceAttributionNode } = require('../langgraph/nodes/sourceAttributionNode');

class ResponseAgent extends BaseAgent {
  constructor() {
    super('Response Agent', 'Communication Specialist');
  }

  async run(state) {
    // Step 1: Build Prompt
    const promptUpdates = await promptBuilderNode(state);
    
    // Step 2: Generate Response
    const responseUpdates = await responseGeneratorNode({ ...state, ...promptUpdates });

    // Step 3: Source Attribution
    const attributionUpdates = await sourceAttributionNode({ ...state, ...responseUpdates });

    return {
      ...promptUpdates,
      ...responseUpdates,
      ...attributionUpdates,
      tracking: {
        answerLength: (responseUpdates.answer || '').length,
        sourceCount: (attributionUpdates.sourceAttribution || []).length
      }
    };
  }
}

module.exports = { ResponseAgent };
