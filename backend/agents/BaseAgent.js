/**
 * BASE AGENT CLASS
 * 
 * Defines the core interface and shared behavior for all agents.
 * Provides execution tracking, timing, and error handling.
 */
class BaseAgent {
  constructor(name, role) {
    this.name = name;
    this.role = role;
  }

  /**
   * Execute the agent's logic.
   * @param {object} state - Shared LangGraph state
   * @returns {Promise<object>} Updates to merge into the shared state
   */
  async execute(state) {
    const startTime = Date.now();
    const { emitEvent, sessionId } = state;

    if (emitEvent) {
      emitEvent(this.name, 'running', startTime, { role: this.role });
    }

    try {
      const updates = await this.run(state);
      const endTime = Date.now();
      const durationMs = endTime - startTime;

      if (emitEvent) {
        emitEvent(this.name, 'completed', startTime, {
          durationMs,
          ...updates.tracking
        });
      }

      // Track execution in state
      const execution = {
        agent: this.name,
        role: this.role,
        startTime,
        endTime,
        durationMs,
        status: 'success',
        ...updates.tracking
      };

      return {
        ...updates,
        agentExecutions: [...(state.agentExecutions || []), execution],
        activeAgent: this.name
      };
    } catch (error) {
      console.error(`❌ Agent [${this.name}] failed:`, error.message);
      const execution = {
        agent: this.name,
        role: this.role,
        startTime,
        status: 'error',
        error: error.message
      };

      return {
        errors: [...(state.errors || []), { agent: this.name, message: error.message }],
        agentExecutions: [...(state.agentExecutions || []), execution]
      };
    }
  }

  /**
   * To be implemented by subclasses.
   */
  async run(state) {
    throw new Error('Agent run() method not implemented');
  }
}

module.exports = { BaseAgent };
