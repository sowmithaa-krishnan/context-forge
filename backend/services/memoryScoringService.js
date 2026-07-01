const COLLECTIONS = require('../config/collections');

/**
 * Calculates priority score based on:
 * priorityScore = (importance * 0.5) + (frequency * 0.2) + (recency * 0.2) + (pinScore * 0.1)
 * 
 * Variables are normalized to a 0-10 scale.
 */
function calculatePriorityScore({ importance, accessCount, lastAccessed, pinned }) {
  const impNormalized = Math.max(0, Math.min(10, importance || 5));
  const freqNormalized = Math.max(0, Math.min(10, accessCount || 0));
  
  // Recency calculation using 48-hour half-life exponential decay
  let recencyNormalized = 10; // Default to max recency if never accessed or timestamp missing
  if (lastAccessed) {
    const diffMs = Date.now() - new Date(lastAccessed).getTime();
    const diffHours = Math.max(0, diffMs / (1000 * 60 * 60));
    recencyNormalized = 10 * Math.exp(-diffHours / 48);
  }
  
  const pinScore = pinned ? 10 : 0;
  
  const priorityScore = (impNormalized * 0.5) + (freqNormalized * 0.2) + (recencyNormalized * 0.2) + (pinScore * 0.1);
  return parseFloat(priorityScore.toFixed(3));
}

/**
 * Update access counts and last accessed values in Weaviate and recalculate priorityScore.
 */
async function updateMemoryAccess(client, memoryUuid, currentAccessCount, importance, pinned = false) {
  try {
    const collection = client.collections.get(COLLECTIONS.MEMORY);
    const accessCount = (currentAccessCount || 0) + 1;
    const lastAccessed = new Date().toISOString();
    
    const priorityScore = calculatePriorityScore({
      importance,
      accessCount,
      lastAccessed,
      pinned
    });
    
    await collection.data.update({
      id: memoryUuid,
      properties: {
        accessCount,
        lastAccessed,
        priorityScore
      }
    });
    
    return { accessCount, lastAccessed, priorityScore };
  } catch (err) {
    console.error(`❌ Failed to update memory metrics for ${memoryUuid}:`, err.message);
    return null;
  }
}

module.exports = {
  calculatePriorityScore,
  updateMemoryAccess
};
