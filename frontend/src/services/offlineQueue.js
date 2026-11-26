import axios from "axios";

const DB_NAME = "AMS_OfflineDB";
const DB_VERSION = 1;
const STORE_NAME = "offline_queue";

// Helper to open IndexedDB
const openDB = () => {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onerror = (event) => {
      console.error("IndexedDB error:", event.target.error);
      reject(event.target.error);
    };

    request.onsuccess = (event) => {
      resolve(event.target.result);
    };

    request.onupgradeneeded = (event) => {
      const db = event.target.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: "id", autoIncrement: true });
      }
    };
  });
};

// Add request to offline queue
export const addToQueue = async ({ url, method, data, headers = {} }) => {
  try {
    const db = await openDB();
    const tx = db.transaction(STORE_NAME, "readwrite");
    const store = tx.objectStore(STORE_NAME);

    const item = {
      url,
      method,
      data,
      headers,
      timestamp: new Date().toISOString(),
      status: "pending"
    };

    return new Promise((resolve, reject) => {
      const req = store.add(item);
      req.onsuccess = () => {
        console.log("[Offline Queue] Added request to IndexedDB:", url);
        window.dispatchEvent(new CustomEvent("ams_offline_queue_updated"));
        resolve(req.result);
      };
      req.onerror = () => reject(req.error);
    });
  } catch (err) {
    console.error("Failed to add to offline queue:", err);
  }
};

// Get all pending items in offline queue
export const getQueue = async () => {
  try {
    const db = await openDB();
    const tx = db.transaction(STORE_NAME, "readonly");
    const store = tx.objectStore(STORE_NAME);

    return new Promise((resolve, reject) => {
      const req = store.getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
  } catch (err) {
    console.error("Failed to get offline queue:", err);
    return [];
  }
};

// Remove item from queue after successful sync
export const removeFromQueue = async (id) => {
  try {
    const db = await openDB();
    const tx = db.transaction(STORE_NAME, "readwrite");
    const store = tx.objectStore(STORE_NAME);

    return new Promise((resolve, reject) => {
      const req = store.delete(id);
      req.onsuccess = () => {
        window.dispatchEvent(new CustomEvent("ams_offline_queue_updated"));
        resolve();
      };
      req.onerror = () => reject(req.error);
    });
  } catch (err) {
    console.error("Failed to remove from offline queue:", err);
  }
};

// Sync all queued items to server when online
export const syncOfflineQueue = async (onToast) => {
  if (!navigator.onLine) {
    console.log("[Offline Queue] Still offline, skipping sync.");
    return;
  }

  const queue = await getQueue();
  if (queue.length === 0) return;

  console.log(`[Offline Queue] Syncing ${queue.length} pending items to server...`);
  let successCount = 0;

  for (const item of queue) {
    try {
      const token = localStorage.getItem("token");
      const headers = {
        ...item.headers,
        Authorization: token ? `Bearer ${token}` : undefined
      };

      await axios({
        url: item.url,
        method: item.method,
        data: item.data,
        headers
      });

      await removeFromQueue(item.id);
      successCount++;
    } catch (err) {
      console.error(`[Offline Queue] Sync failed for ${item.url}:`, err);
      // If 400 or 403 or 404, we might remove or keep depending on error, keep for now if network failure
      if (err.response && (err.response.status >= 400 && err.response.status < 500)) {
        // Client error, remove from queue so it doesn't block forever
        await removeFromQueue(item.id);
      }
    }
  }

  if (successCount > 0 && onToast) {
    onToast(`⚡ Berhasil mensinkronkan ${successCount} data dari antrean offline ke server!`, "success");
  }
  window.dispatchEvent(new CustomEvent("ams_offline_queue_updated"));
};

// Auto sync listener when browser comes online
window.addEventListener("online", () => {
  console.log("[Offline Queue] Network connection restored. Auto-syncing...");
  syncOfflineQueue((msg, type) => {
    // Dispatch custom event for UI notifications
    window.dispatchEvent(new CustomEvent("ams_toast", { detail: { message: msg, type } }));
  });
});
