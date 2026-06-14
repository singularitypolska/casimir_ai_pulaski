/**
 * In-memory consult history (max 20 entries)
 */

const MAX_HISTORY = 20;

export function createHistoryStore() {
  const entries = [];

  return {
    add(entry) {
      entries.unshift(entry);
      if (entries.length > MAX_HISTORY) entries.pop();
      return entry;
    },
    list(limit = 12) {
      return entries.slice(0, limit);
    },
    getAll() {
      return [...entries];
    },
  };
}