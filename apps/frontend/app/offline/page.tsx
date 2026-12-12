"use client";

import Link from "next/link";
import { WifiOff, RefreshCw, Zap } from "lucide-react";
import { Button } from "@/app/components/ui/button";

export default function OfflinePage() {
  return (
    <div className="min-h-screen bg-[#05060b] text-white flex items-center justify-center p-6">
      <div className="glass-card max-w-md w-full p-8 text-center space-y-5">
        <div className="w-14 h-14 rounded-2xl bg-violet-500/15 border border-violet-500/30 flex items-center justify-center mx-auto">
          <WifiOff className="w-7 h-7 text-violet-300" />
        </div>
        <div>
          <h1 className="text-2xl font-display font-bold mb-2">You are offline</h1>
          <p className="text-sm text-slate-400">
            Outflo could not reach the local or cloud API server. Reconnect or retry below.
          </p>
        </div>
        <div className="flex items-center justify-center gap-3">
          <Button onClick={() => window.location.reload()} className="gap-2">
            <RefreshCw className="w-4 h-4" />
            Retry
          </Button>
          <Link href="/app/dashboard">
            <Button variant="outline" className="gap-2">
              <Zap className="w-4 h-4" />
              Dashboard
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
