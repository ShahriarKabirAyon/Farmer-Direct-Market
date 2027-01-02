// Counts tries, so nobody can guess passwords or codes by trying very many.
const createLimiter = ({ max, waitMs }) => {
  const tries = new Map(); // id -> { count, until }

  return {
    // Counts one try. Returns false when there were already too many.
    take(id) {
      const now = Date.now();
      if (tries.size > 10000) {
        for (const [key, value] of tries) if (value.until <= now) tries.delete(key);
      }

      const saved = tries.get(id);
      if (!saved || saved.until <= now) {
        tries.set(id, { count: 1, until: now + waitMs });
        return true;
      }
      if (saved.count >= max) return false;

      saved.count++;
      if (saved.count === max) saved.until = now + waitMs;
      return true;
    },

    // After a correct password or code the counting starts again
    clear(id) {
      tries.delete(id);
    },
  };
};

module.exports = createLimiter;
