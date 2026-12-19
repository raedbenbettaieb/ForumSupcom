// Browser pieces the client modules need under Node: IndexedDB (fake), Web Storage (memory).
import "fake-indexeddb/auto";

const memoryStorage = () => {
  const m = new Map();
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k),
    clear: () => m.clear(),
    key: (i) => [...m.keys()][i] ?? null,
    get length() { return m.size; },
  };
};
if (typeof globalThis.localStorage === "undefined") globalThis.localStorage = memoryStorage();
if (typeof globalThis.sessionStorage === "undefined") globalThis.sessionStorage = memoryStorage();
