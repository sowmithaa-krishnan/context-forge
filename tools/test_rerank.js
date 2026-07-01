const { rerankMemoryLayers } = require('../backend/services/rerankerService');

const query = 'project goals preferences';
const sessionId = 'session-123';

const now = new Date().toISOString();

const candidates = [
  {
    content: 'User likes open-source projects and contributes to repos frequently.',
    similarityScore: 0.85,
    timestamp: new Date(Date.now() - 1000 * 60 * 60 * 24 * 2).toISOString(), // 2 days ago
    layer: 'long_term',
    accessCount: 3
  },
  {
    fact: 'Pinned: user is currently working on project X that targets performance.',
    similarityScore: 0.6,
    timestamp: now,
    layer: 'episodic',
    importanceScore: 2
  },
  {
    content: 'Older note about hobbies and side projects.',
    similarityScore: 0.7,
    timestamp: new Date(Date.now() - 1000 * 60 * 60 * 24 * 30).toISOString(), // 30 days ago
    layer: 'long_term'
  }
];

const ranked = rerankMemoryLayers(query, candidates, sessionId, 5);
console.log('\nReturned ranked length:', ranked.length);

module.exports = {};
