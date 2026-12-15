"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { ToastContainer } from "@/app/components/toast/toast-container";
import ErrorBoundary from "@/app/components/error-boundary";
import { GlobalRouteProgress } from "@/app/components/global-loading";
import { OfflineStatusBanner } from "@/app/components/offline-status-banner";
import { BackendGate } from "@/app/components/backend-gate";
import { SystemOwnerAuthProvider } from "@/app/hooks/useSystemOwnerAuth";

const WORKSPACE_OFFLINE_ROUTES = [
  "/offline",
  "/app/dashboard",
  "/app/automation",
  "/app/leads",
  "/app/scraping",
  "/app/campaigns",
  "/app/sequences",
  "/app/ai",
  "/app/ai-providers",
  "/app/inbox",
  "/app/calendar",
  "/app/analytics",
  "/app/settings",
  "/app/team",
  "/app/billing",
];

const SYSTEM_OWNER_OFFLINE_ROUTES = [
  "/system-owner/dashboard",
  "/system-owner/health",
  "/system-owner/notifications",
  "/system-owner/plans",
  "/system-owner/cms",
  "/system-owner/payments",
  "/system-owner/smtp",
  "/system-owner/ai-providers",
  "/system-owner/organizations",
  "/system-owner/email/queue",
  "/system-owner/email/analytics",
  "/system-owner/email/bounces",
  "/system-owner/email/templates",
  "/system-owner/email/triggers",
];

/** Query + toasts + system owner auth + PWA service worker registration. */
export function RootProviders({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const warmedAuthRef = useRef(false);
  const warmedSoRef = useRef(false);
  const wantReloadRef = useRef(false);
  const [updateReady, setUpdateReady] = useState(false);
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { staleTime: 60 * 1000, retry: 1 },
        },
      })
  );

  /** Warm offline routes only when the browser is idle, so the UI stays snappy. */
  const warmRoutes = useCallback((routes: string[]) => {
    const send = () => {
      navigator.serviceWorker.ready
        .then((reg) => {
          const target = navigator.serviceWorker.controller || reg.active;
          target?.postMessage({ type: "WARM_APP_ROUTES", routes });
        })
        .catch(() => undefined);
    };
    if (typeof window !== "undefined" && "requestIdleCallback" in window) {
      (window as unknown as { requestIdleCallback: (cb: () => void, opts?: { timeout: number }) => void })
        .requestIdleCallback(send, { timeout: 5000 });
    } else {
      setTimeout(send, 1500);
    }
  }, []);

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

  useEffect(() => {
    if (
      typeof window === "undefined" ||
      !("serviceWorker" in navigator) ||
      !pathname?.startsWith("/app") ||
      warmedAuthRef.current
    ) {
      return;
    }
    warmedAuthRef.current = true;
    warmRoutes(WORKSPACE_OFFLINE_ROUTES);
  }, [pathname, warmRoutes]);

  useEffect(() => {
    if (
      typeof window === "undefined" ||
      !("serviceWorker" in navigator) ||
      !pathname?.startsWith("/system-owner") ||
      warmedSoRef.current
    ) {
      return;
    }
    warmedSoRef.current = true;
    warmRoutes(SYSTEM_OWNER_OFFLINE_ROUTES);
  }, [pathname, warmRoutes]);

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
