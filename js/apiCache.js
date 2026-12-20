/**
 * MIT License
 *
 * Copyright (c) 2019-2023 mra42 (https://github.com/mra42), dozed (https://github.com/dozed)
 */

// cached values become stale after (86400000 = 24h) millisecs
const expiresAfter = 86400000;

const keyPrefix = "OnlyCCFA_";

// Storage can be blocked or full on the host page.
const fallbackCache = new Map();
const apiCache = {
  setItem(key, value) {
    const item = { value, expires: Date.now() + expiresAfter };
    try {
      localStorage.setItem(keyPrefix + key, JSON.stringify(item));
      fallbackCache.delete(key);
    } catch {
      if (fallbackCache.size >= 100)
        fallbackCache.delete(fallbackCache.keys().next().value);
      fallbackCache.set(key, item);
    }
  },
  getItem(key) {
    try {
      const item =
        fallbackCache.get(key) ??
        JSON.parse(localStorage.getItem(keyPrefix + key));
      if (item && Number.isFinite(item.expires) && item.expires > Date.now())
        return item.value;
      if (!item) return null;
    } catch {
      // Ignore malformed entries.
    }
    this.removeItem(key);
    return null;
  },
  removeItem(key) {
    fallbackCache.delete(key);
    try {
      localStorage.removeItem(keyPrefix + key);
    } catch {
      /* Storage disabled */
    }
  },
};
