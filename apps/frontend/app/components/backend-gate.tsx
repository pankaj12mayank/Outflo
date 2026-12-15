"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { Loader2, RefreshCw, ServerOff } from "lucide-react";
import api from "@/app/lib/api";
import { Button } from "@/app/components/ui/button";

type GateState = "checking" | "online" | "offline";

/**
 * Blocks workspace rendering until the Outflo API answers.
 *
 * The UI is statically pre-rendered, so without this gate a browser could show
 * a stale shell (and cached data) while the backend is down, which is exactly
 * where hydration/data mismatches come from. `/offline` stays reachable so the
 * service worker fallback page never dead-ends.
 */
export function BackendGate({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const exempt = pathname === "/offline" || pathname === "/landing";
  const [state, setState] = useState<GateState>(exempt ? "online" : "checking");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (exempt) {
      setState("online");
      return;
    }

    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const check = async () => {
      try {
        await api.get("/api/v1/health", {
          timeout: 4000,
          skipGlobalErrorToast: true,
        } as never);
        if (!cancelled) setState("online");
      } catch {
        if (!cancelled) {
          setState("offline");
          timer = setTimeout(check, 4000);
        }
      }
    };

    check();
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [exempt, attempt]);

  if (exempt || state === "online") {
    return <>{children}</>;
  }

  if (state === "checking") {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#050508] text-slate-400 text-sm">
        <Loader2 className="w-5 h-5 animate-spin mr-3 text-sky-400" />
        Connecting to Outflo engine…
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#050508] px-6">
      <div className="max-w-md w-full text-center rounded-2xl border border-white/10 bg-white/[0.03] p-8">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center mb-5">
          <ServerOff className="w-7 h-7 text-amber-400" />
        </div>
        <h1 className="text-xl font-display font-bold text-white mb-2">
          Backend server is not running
        </h1>
        <p className="text-sm text-slate-400 mb-6">
          Outflo needs its API before loading your workspace, so nothing stale or
          mismatched is shown. Start it and this page reconnects automatically.
        </p>
        <code className="block text-xs text-left bg-black/40 border border-white/10 rounded-xl p-3 text-slate-300 mb-6 overflow-x-auto whitespace-pre">
          {"cd apps/backend\npython -m uvicorn app.main:app --host 127.0.0.1 --port 8000"}
        </code>
        <Button
          onClick={() => {
            setState("checking");
            setAttempt((n) => n + 1);
          }}
          className="gap-2"
        >
          <RefreshCw className="w-4 h-4" />
          Retry now
        </Button>
        <p className="text-xs text-slate-500 mt-4">Auto-retrying every 4 seconds…</p>
      </div>
    </div>
  );
}
