"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { ToastContainer } from "@/app/components/toast/toast-container";
import ErrorBoundary from "@/app/components/error-boundary";
import { GlobalRouteProgress } from "@/app/components/global-loading";
import { SystemOwnerAuthProvider } from "@/app/hooks/useSystemOwnerAuth";

/** Query + toasts + system owner auth + PWA service worker registration. */
export function RootProviders({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { staleTime: 60 * 1000, retry: 1 },
        },
      })
  );

  useEffect(() => {
    if (typeof window !== "undefined" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    }
  }, []);

  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <SystemOwnerAuthProvider>
          <GlobalRouteProgress />
          {children}
          <ToastContainer />
        </SystemOwnerAuthProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}
