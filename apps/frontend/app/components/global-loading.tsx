"use client";

import { useIsFetching, useIsMutating } from "@tanstack/react-query";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

function OrbitalSpinner() {
  return (
    <span className="relative flex h-14 w-14 items-center justify-center" aria-hidden="true">
      <span className="absolute inset-0 rounded-full border-2 border-indigo-500/20" />
      <span className="absolute inset-0 animate-spin rounded-full border-2 border-transparent border-t-violet-500 border-r-cyan-400" />
      <span
        className="absolute inset-2 animate-spin rounded-full border border-transparent border-b-emerald-400"
        style={{ animationDirection: "reverse", animationDuration: "1.4s" }}
      />
      <span className="h-2.5 w-2.5 rounded-full bg-indigo-400 shadow-[0_0_16px_rgba(139,92,246,0.9)]" />
    </span>
  );
}

/**
 * Full-screen loading overlay rendered through a portal over the app shell,
 * with the page content blurred behind it. It disappears as soon as the
 * route/data finishes loading.
 */
export function LoadingOverlay({ label = "Loading..." }: { label?: string }) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const overlay = (
    <div
      role="status"
      aria-live="polite"
      aria-label={label}
      className="fixed inset-0 z-[180] flex items-center justify-center bg-[#050508]/45 backdrop-blur-md pointer-events-auto"
    >
      <div className="flex flex-col items-center gap-4 rounded-2xl border border-white/10 bg-[#0b0d15]/75 px-9 py-7 shadow-2xl backdrop-blur-xl">
        <OrbitalSpinner />
        <p className="text-sm font-medium text-slate-300 tracking-wide">{label}</p>
      </div>
    </div>
  );

  // SSR renders the overlay inline; after hydration it moves to <body>.
  if (!mounted) return overlay;
  return createPortal(overlay, document.body);
}

/** Full-page 3D obsidian loader used by root route segments. */
export function GlobalLoading({ label = "Initializing Outflo..." }: { label?: string }) {
  return <LoadingOverlay label={label} />;
}

/** In-layout loader used while an app or system-owner route is loading. */
export function SectionLoading({ label = "Loading workspace..." }: { label?: string }) {
  return <LoadingOverlay label={label} />;
}

/**
 * Global top progress & active background network sync bar.
 * Combines route transitions + React Query active fetching/mutating state.
 */
export function GlobalRouteProgress() {
  const pathname = usePathname();
  const isFetching = useIsFetching();
  const isMutating = useIsMutating();
  const [navigating, setNavigating] = useState(false);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearTimer = () => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
  };

  useEffect(() => {
    setNavigating(false);
    clearTimer();
    return clearTimer;
  }, [pathname]);

  useEffect(() => {
    const handleClick = (event: MouseEvent) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      ) {
        return;
      }
      const anchor = (event.target as HTMLElement | null)?.closest("a");
      if (!anchor) return;
      const href = anchor.getAttribute("href");
      if (
        !href ||
        href.startsWith("#") ||
        href.startsWith("http") ||
        href.startsWith("mailto:") ||
        href.startsWith("tel:") ||
        anchor.target === "_blank" ||
        anchor.hasAttribute("download")
      ) {
        return;
      }
      const target = new URL(anchor.href, window.location.href);
      if (target.pathname === pathname) return;

      setNavigating(true);
      clearTimer();
      timeoutRef.current = setTimeout(() => setNavigating(false), 12000);
    };

    document.addEventListener("click", handleClick, true);
    return () => {
      document.removeEventListener("click", handleClick, true);
      clearTimer();
    };
  }, [pathname]);

  const busy = navigating || isFetching > 0 || isMutating > 0;
  if (!busy) return null;

  return (
    <div
      className="pointer-events-none fixed inset-x-0 top-0 z-[210] h-[3px] overflow-hidden bg-indigo-500/15"
      role="progressbar"
      aria-label="Loading"
    >
      <span className="route-progress-bar" />
    </div>
  );
}
