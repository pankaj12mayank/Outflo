"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { ToastContainer } from "@/app/components/toast/toast-container";
import ErrorBoundary from "@/app/components/error-boundary";
import { GlobalRouteProgress } from "@/app/components/global-loading";
import { OfflineStatusBanner } from "@/app/components/offline-status-banner";
import { SystemOwnerAuthProvider } from "@/app/hooks/useSystemOwnerAuth";

const WORKSPACE_OFFLINE_ROUTES = [
  "/offline",
  "/app/dashboard",
  "/app/leads",
  "/app/campaigns",
  "/app/sequences",
  "/app/automation",
  "/app/calendar",
  "/app/analytics",
];

/** Query + toasts + system owner auth + PWA service worker registration. */
export function RootProviders({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const warmedAuthRef = useRef(false);
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { staleTime: 60 * 1000, retry: 1 },
        },
      })
  );

  useEffect(() => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker
      .register("/sw.js")
      .then(() => navigator.serviceWorker.ready)
      .then((reg) => {
        const target = navigator.serviceWorker.controller || reg.active;
        target?.postMessage({
          type: "WARM_APP_ROUTES",
          routes: ["/offline", "/landing", "/login", "/register"],
        });
      })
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
    navigator.serviceWorker.ready
      .then((reg) => {
        const target = navigator.serviceWorker.controller || reg.active;
        target?.postMessage({
          type: "WARM_APP_ROUTES",
          routes: WORKSPACE_OFFLINE_ROUTES,
        });
      })
      .catch(() => undefined);
  }, [pathname]);

  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <SystemOwnerAuthProvider>
          <GlobalRouteProgress />
          {children}
          <OfflineStatusBanner />
          <ToastContainer />
        </SystemOwnerAuthProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}
