function allocateTokenBudget(totalTokens = 8000) {
    return {
      history: Math.floor(totalTokens * 0.20),
      shortTerm: Math.floor(totalTokens * 0.15),
      longTerm: Math.floor(totalTokens * 0.15),
      documents: Math.floor(totalTokens * 0.40),
      reserve: Math.floor(totalTokens * 0.10)
    };
  }

  module.exports = { allocateTokenBudget };