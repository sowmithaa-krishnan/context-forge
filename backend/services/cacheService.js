/**
 * Simple in-memory cache for embeddings to reduce repeated API calls.
 */
class EmbeddingCache {
  constructor(maxSize = 100) {
    this.cache = new Map();
    this.maxSize = maxSize;
  }

  get(text) {
    return this.cache.get(text);
  }

  set(text, vector) {
    if (this.cache.size >= this.maxSize) {
      // Simple LRU-ish: delete the first key
      const firstKey = this.cache.keys().next().value;
      this.cache.delete(firstKey);
    }
    this.cache.set(text, vector);
  }

  clear() {
    this.cache.clear();
  }
}

module.exports = new EmbeddingCache();
