/**
 * Temporal decay for long-term semantic memory.
 * score_weight = exp(-λ * age_in_days)
 */

const DEFAULT_LAMBDA = parseFloat(process.env.MEMORY_DECAY_LAMBDA || '0.05');

function ageInDays(timestamp) {
  const ms = Date.now() - new Date(timestamp).getTime();
  return ms / (1000 * 60 * 60 * 24);
}

function computeMemoryDecay(timestamp, lambda = DEFAULT_LAMBDA) {
  if (!timestamp) return 1;
  const age = ageInDays(timestamp);
  return Math.exp(-lambda * age);
}

function applyDecayToMemories(memories, lambda = DEFAULT_LAMBDA) {
  return memories.map(memory => ({
    ...memory,
    decayFactor: computeMemoryDecay(memory.timestamp, lambda),
    decayedScore: (memory.score || memory.similarityScore || 0) * computeMemoryDecay(memory.timestamp, lambda)
  }));
}

module.exports = {
  DEFAULT_LAMBDA,
  ageInDays,
  computeMemoryDecay,
  applyDecayToMemories
};
