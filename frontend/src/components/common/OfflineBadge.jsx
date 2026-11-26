import { useState, useEffect } from "react";
import { Wifi, WifiOff, RefreshCw } from "lucide-react";
import { getQueue, syncOfflineQueue } from "../../services/offlineQueue";
import { useToast } from "../../hooks/useToast";

export default function OfflineBadge() {
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [queueLength, setQueueLength] = useState(0);
  const [isSyncing, setIsSyncing] = useState(false);
  const { addToast } = useToast();

  const updateQueueStatus = async () => {
    try {
      const queue = await getQueue();
      setQueueLength(queue.length);
    } catch (err) {
      console.error("Error checking offline queue:", err);
    }
  };

  useEffect(() => {
    updateQueueStatus();

    const handleOnline = () => {
      setIsOnline(true);
      updateQueueStatus();
      syncOfflineQueue((msg, type) => addToast(msg, type));
    };

    const handleOffline = () => {
      setIsOnline(false);
      updateQueueStatus();
      addToast("📴 Mode Offline aktif. Data lapangan akan disimpan di antrean lokal.", "warning");
    };

    const handleQueueUpdated = () => {
      updateQueueStatus();
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    window.addEventListener("ams_offline_queue_updated", handleQueueUpdated);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("ams_offline_queue_updated", handleQueueUpdated);
    };
  }, [addToast]);

  const handleManualSync = async () => {
    if (!isOnline) {
      addToast("Koneksi internet belum tersedia.", "error");
      return;
    }
    setIsSyncing(true);
    await syncOfflineQueue((msg, type) => addToast(msg, type));
    setIsSyncing(false);
  };

  // When online and no items in queue, render nothing so the navbar stays clean and professional
  if (isOnline && queueLength === 0) {
    return null;
  }

  return (
    <div 
      onClick={handleManualSync}
      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold shadow-sm cursor-pointer transition-all whitespace-nowrap flex-shrink-0 ${
        !isOnline 
          ? "bg-amber-500 hover:bg-amber-600 text-white animate-pulse" 
          : "bg-blue-600 hover:bg-blue-700 text-white"
      }`}
      title={!isOnline ? "Mode Offline - Klik saat online untuk sinkronisasi" : "Klik untuk sinkronisasi sekarang"}
    >
      {!isOnline ? (
        <WifiOff className="w-3.5 h-3.5 flex-shrink-0" />
      ) : (
        <RefreshCw className={`w-3.5 h-3.5 flex-shrink-0 ${isSyncing ? "animate-spin" : ""}`} />
      )}
      <span>
        {!isOnline ? `Offline (${queueLength} antrean)` : `Mensinkronkan (${queueLength})...`}
      </span>
    </div>
  );
}
