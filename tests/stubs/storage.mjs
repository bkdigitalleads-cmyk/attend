// In-memory AsyncStorage for the rating-ask checks. Reset with globalThis.__storage.clear().
const store = (globalThis.__storage ??= new Map());
const AsyncStorage = {
  getItem: async (k) => (store.has(k) ? store.get(k) : null),
  setItem: async (k, v) => {
    store.set(k, String(v));
  },
  removeItem: async (k) => {
    store.delete(k);
  },
};
export default AsyncStorage;
