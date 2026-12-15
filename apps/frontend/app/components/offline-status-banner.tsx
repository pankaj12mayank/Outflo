"use client";

import { useCallback, useEffect, useState } from "react";
import { RefreshCw, WifiOff, CloudUpload } from "lucide-react";
import api from "@/app/lib/api";
import { flushOfflineQueue, getOfflineQueue } from "@/app/lib/offline-sync";
import { toast } from "@/app/components/toast/toast-store";

export function OfflineStatusBanner() {
  const [isOnline, setIsOnline] = useState(true);
  const [serverUnreachable, setServerUnreachable] = useState(false);
  const [queuedCount, setQueuedCount] = useState(0);
  const [syncing, setSyncing] = useState(false);

  const refreshState = () => {
    if (typeof navigator !== "undefined") {
      setIsOnline(navigator.onLine);
    }
    setQueuedCount(getOfflineQueue().length);
  };

  const handleSync = useCallback(async (silent = false) => {
    setSyncing(true);
    try {
      const result = await flushOfflineQueue(api);
      setQueuedCount(result.remaining);
      if (result.synced > 0 && !silent) {
        toast.success("Offline changes synced", `${result.synced} queued action(s) synced to Outflo.`);
      }
    } finally {
      setSyncing(false);
    }
  }, []);

  useEffect(() => {
    refreshState();

    const onOnline = () => {
      setIsOnline(true);
      setServerUnreachable(false);
      handleSync(false);
    };
    const onOffline = () => {
      setIsOnline(false);
      refreshState();
    };
    const onServerUnreachable = () => {
      setServerUnreachable(true);
      refreshState();
    };
    const onServerReachable = () => {
      setServerUnreachable(false);
    };
    const onCustom = () => refreshState();

    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    window.addEventListener("outflo-server-unreachable", onServerUnreachable);
    window.addEventListener("outflo-server-reachable", onServerReachable);
    window.addEventListener("outflo-offline-state", onCustom);

    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("outflo-server-unreachable", onServerUnreachable);
      window.removeEventListener("outflo-server-reachable", onServerReachable);
      window.removeEventListener("outflo-offline-state", onCustom);
    };
  }, [handleSync]);

  const offlineOrDisconnected = !isOnline || serverUnreachable;

  if (!offlineOrDisconnected && queuedCount === 0) {
    return null;
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 right-4 z-50 flex items-center gap-3 rounded-xl border border-amber-500/35 bg-slate-950/95 px-3.5 py-2 text-xs text-amber-100 shadow-2xl backdrop-blur-md"
    >
      {offlineOrDisconnected ? (
        <WifiOff className="h-4 w-4 text-amber-400 shrink-0" />
      ) : (
        <CloudUpload className="h-4 w-4 text-emerald-400 shrink-0" />
      )}
      <span className="font-medium">
        {!isOnline
          ? `Offline Mode • Cached data active${queuedCount > 0 ? ` (${queuedCount} queued)` : ""}`
          : serverUnreachable
          ? `Backend Disconnected • Viewing cached shell${queuedCount > 0 ? ` (${queuedCount} queued)` : ""}`
          : `${queuedCount} offline change(s) ready to sync`}
      </span>
      {queuedCount > 0 && (
        <button
          type="button"
          onClick={() => handleSync(false)}
          disabled={syncing || !isOnline || serverUnreachable}
          className="inline-flex items-center gap-1 rounded-lg bg-amber-500/20 px-2.5 py-1 font-semibold text-amber-200 hover:bg-amber-500/30 disabled:opacity-50 transition-colors"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${syncing ? "animate-spin" : ""}`} />
          {syncing ? "Syncing..." : "Sync Now"}
        </button>
      )}
    </div>
  );
}
