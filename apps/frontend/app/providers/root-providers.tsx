"use client";

import { QueryClientProvider } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState } from "react";
import { ToastContainer } from "@/app/components/toast/toast-container";
import ErrorBoundary from "@/app/components/error-boundary";
import { GlobalRouteProgress } from "@/app/components/global-loading";
import { OfflineStatusBanner } from "@/app/components/offline-status-banner";
import { BackendGate } from "@/app/components/backend-gate";
import { SystemOwnerAuthProvider } from "@/app/hooks/useSystemOwnerAuth";
import { queryClient } from "@/app/lib/query-client";

/** Query + toasts + system owner auth + PWA service worker registration. */
export function RootProviders({ children }: { children: React.ReactNode }) {
  const wantReloadRef = useRef(false);
  const [updateReady, setUpdateReady] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;

    const onControllerChange = () => {
      if (wantReloadRef.current) window.location.reload();
    };
    navigator.serviceWorker.addEventListener("controllerchange", onControllerChange);

    let interval: ReturnType<typeof setInterval> | undefined;
    let checkForUpdate: (() => void) | undefined;

    navigator.serviceWorker
      .register("/sw.js")
      .then((reg) => {
        const detect = () => {
          if (reg.waiting && navigator.serviceWorker.controller) setUpdateReady(true);
        };
        detect();
        reg.addEventListener("updatefound", () => {
          const installing = reg.installing;
          installing?.addEventListener("statechange", () => {
            if (installing.state === "installed" && navigator.serviceWorker.controller) {
              setUpdateReady(true);
            }
          });
        });
        checkForUpdate = () => {
          reg.update().catch(() => undefined);
        };
        window.addEventListener("focus", checkForUpdate);
        interval = setInterval(checkForUpdate, 30 * 60 * 1000);
      })
      .catch(() => undefined);

    return () => {
      navigator.serviceWorker.removeEventListener("controllerchange", onControllerChange);
      if (checkForUpdate) window.removeEventListener("focus", checkForUpdate);
      if (interval) clearInterval(interval);
    };
  }, []);

  const applyUpdate = useCallback(() => {
    wantReloadRef.current = true;
    navigator.serviceWorker
      .getRegistration()
      .then((reg) => reg?.waiting?.postMessage({ type: "SKIP_WAITING" }))
      .catch(() => undefined);
  }, []);

  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <SystemOwnerAuthProvider>
          <GlobalRouteProgress />
          <BackendGate>{children}</BackendGate>
          <OfflineStatusBanner />
          <ToastContainer />
          {updateReady && (
            <div className="fixed bottom-16 left-1/2 z-[220] flex -translate-x-1/2 items-center gap-3 rounded-xl border border-sky-500/35 bg-slate-950/95 px-4 py-2.5 text-xs text-slate-200 shadow-2xl backdrop-blur-md">
              <span>New Outflo version available.</span>
              <button
                type="button"
                onClick={applyUpdate}
                className="rounded-lg bg-sky-500/20 px-2.5 py-1 font-semibold text-sky-200 transition-colors hover:bg-sky-500/30"
              >
                Reload
              </button>
            </div>
          )}
        </SystemOwnerAuthProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}
