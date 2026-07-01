/**
 * Score and filter memory facts by importance (1–10).
 * Only facts with score >= MIN_IMPORTANCE are persisted.
 */

const MIN_IMPORTANCE = 7;

const HIGH_SIGNAL = [
  'name', 'named', 'preference', 'prefer', 'goal', 'project', 'skill',
  'work', 'works', 'job', 'career', 'education', 'study', 'university',
  'company', 'engineer', 'developer', 'building', 'use ', 'uses '
];

const LOW_SIGNAL = [
  'hello', 'hi ', 'hey', 'thanks', 'thank you', 'bye', 'goodbye',
  'how are you', 'good morning', 'good night', 'ok', 'okay', 'sure'
];

/**
 * Heuristic importance score for a extracted fact string.
 */
function scoreFact(fact) {
  if (!fact || typeof fact !== 'string') return 0;

  const lower = fact.toLowerCase().trim();
  let score = 5;

  for (const signal of HIGH_SIGNAL) {
    if (lower.includes(signal)) score += 1.5;
  }
  for (const signal of LOW_SIGNAL) {
    if (lower.includes(signal)) score -= 4;
  }

  // Very short utterances are usually noise
  if (lower.split(/\s+/).length < 4) score -= 2;

  return Math.min(10, Math.max(1, Math.round(score)));
}

/**
 * Filter facts by minimum importance threshold.
 * @returns {{ fact: string, importance: number }[]}
 */
function filterByImportance(facts, minScore = MIN_IMPORTANCE) {
  if (!Array.isArray(facts)) return [];

  const scored = facts
    .map(f => (typeof f === 'string' ? f.trim() : ''))
    .filter(Boolean)
    .map(fact => ({ fact, importance: scoreFact(fact) }))
    .filter(item => item.importance >= minScore);

  // Dedupe by normalized text
  const seen = new Set();
  return scored.filter(item => {
    const key = item.fact.toLowerCase().replace(/\s+/g, ' ');
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

module.exports = {
  MIN_IMPORTANCE,
  scoreFact,
  filterByImportance
};
