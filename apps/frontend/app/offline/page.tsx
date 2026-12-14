"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { WifiOff, RefreshCw, Zap, Users, Rocket } from "lucide-react";
import { Button } from "@/app/components/ui/button";
import { getOfflineQueue } from "@/app/lib/offline-sync";

export default function OfflinePage() {
  const [queuedCount, setQueuedCount] = useState(0);

  useEffect(() => {
    setQueuedCount(getOfflineQueue().length);
  }, []);

  return (
    <div className="min-h-screen bg-[#050508] text-white flex items-center justify-center p-6">
      <div className="glass-obsidian rounded-[24px] max-w-md w-full p-8 text-center space-y-5">
        <div className="w-14 h-14 rounded-2xl bg-sky-500/15 border border-sky-500/30 flex items-center justify-center mx-auto">
          <WifiOff className="w-7 h-7 text-sky-400" />
        </div>
        <div>
          <h1 className="text-2xl font-display font-bold mb-2">You are offline</h1>
          <p className="text-sm text-slate-400">
            Outflo could not reach the network server. Cached workspace views and offline queue sync remain available.
          </p>
          {queuedCount > 0 && (
            <p className="mt-2 text-xs text-amber-300 font-medium">
              {queuedCount} offline action(s) saved locally — they will sync automatically once reconnected.
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <Button onClick={() => window.location.reload()} className="gap-2">
            <RefreshCw className="w-4 h-4" />
            Retry
          </Button>
          <Link href="/app/dashboard" prefetch={false}>
            <Button variant="outline" className="gap-2">
              <Zap className="w-4 h-4" />
              Dashboard
            </Button>
          </Link>
          <Link href="/app/leads" prefetch={false}>
            <Button variant="outline" className="gap-2">
              <Users className="w-4 h-4" />
              Leads
            </Button>
          </Link>
          <Link href="/app/campaigns" prefetch={false}>
            <Button variant="outline" className="gap-2">
              <Rocket className="w-4 h-4" />
              Campaigns
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
