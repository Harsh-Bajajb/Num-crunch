type SyncListener = () => void;
const listeners = new Set<SyncListener>();

export const SyncEvents = {
  subscribe(listener: SyncListener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  requestSync() {
    listeners.forEach((listener) => listener());
  },
};
