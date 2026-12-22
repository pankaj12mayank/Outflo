"use client";

import { QueryClient } from "@tanstack/react-query";

/**
 * Single app-wide QueryClient.
 *
 * Keeping one instance in a module (instead of creating it inside a provider)
 * lets non-React code (auth hooks, axios interceptors) clear cached server data
 * on logout or identity switch, so one user's data can never leak into another
 * user's session.
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 60 * 1000, retry: 1 },
  },
});

export default queryClient;
