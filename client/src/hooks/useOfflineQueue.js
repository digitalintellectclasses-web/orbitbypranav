import { useState, useCallback, useRef, useEffect } from 'react';

const DB_NAME = 'orbit-offline';
const STORE_NAME = 'location-queue';

function openDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore(STORE_NAME, { keyPath: 'id', autoIncrement: true });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export default function useOfflineQueue({ onSync, maxBatchSize = 50 } = {}) {
  const [queueSize, setQueueSize] = useState(0);
  const [isSyncing, setIsSyncing] = useState(false);
  const syncTimerRef = useRef(null);

  const enqueue = useCallback(async (point) => {
    try {
      const db = await openDB();
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).add({ ...point, queuedAt: Date.now() });
      await new Promise((resolve) => { tx.oncomplete = resolve; });
      const count = await getQueueSize();
      setQueueSize(count);
    } catch (err) {
      console.warn('[OfflineQueue] Enqueue error:', err);
    }
  }, []);

  const getQueueSize = useCallback(async () => {
    try {
      const db = await openDB();
      const tx = db.transaction(STORE_NAME, 'readonly');
      const count = await new Promise((resolve) => {
        const req = tx.objectStore(STORE_NAME).count();
        req.onsuccess = () => resolve(req.result);
      });
      return count;
    } catch {
      return 0;
    }
  }, []);

  const sync = useCallback(async () => {
    if (isSyncing) return;
    setIsSyncing(true);

    try {
      const db = await openDB();
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const all = await new Promise((resolve) => {
        const req = store.getAll();
        req.onsuccess = () => resolve(req.result || []);
      });

      if (all.length === 0) { setIsSyncing(false); return; }

      const batch = all.slice(0, maxBatchSize);
      if (onSync) await onSync(batch);

      const deleteTx = db.transaction(STORE_NAME, 'readwrite');
      const deleteStore = deleteTx.objectStore(STORE_NAME);
      for (const item of batch) {
        deleteStore.delete(item.id);
      }
      await new Promise((resolve) => { deleteTx.oncomplete = resolve; });

      const remaining = await getQueueSize();
      setQueueSize(remaining);
    } catch (err) {
      console.warn('[OfflineQueue] Sync error:', err);
    }
    setIsSyncing(false);
  }, [isSyncing, onSync, maxBatchSize]);

  useEffect(() => {
    getQueueSize().then(setQueueSize);
    syncTimerRef.current = setInterval(sync, 30000);
    return () => { if (syncTimerRef.current) clearInterval(syncTimerRef.current); };
  }, []);

  const flush = useCallback(async () => {
    await sync();
  }, [sync]);

  return { queueSize, isSyncing, enqueue, sync, flush };
}
