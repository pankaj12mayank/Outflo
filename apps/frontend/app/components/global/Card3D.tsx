"use client";

import React, { useRef, useState } from "react";
import { cn } from "@/app/lib/utils";

const GLOW_PRESETS: Record<string, string> = {
  blue: "rgba(56, 189, 248, 0.16)",
  emerald: "rgba(16, 185, 129, 0.16)",
  indigo: "rgba(99, 102, 241, 0.16)",
  amber: "rgba(245, 158, 11, 0.16)",
  rose: "rgba(244, 63, 94, 0.16)",
  cyan: "rgba(34, 211, 238, 0.16)",
};

interface Card3DProps extends React.HTMLAttributes<HTMLDivElement> {
  intensity?: number;
  glowColor?: string;
  hoverEffect?: "tilt" | "lift" | "none";
  children: React.ReactNode;
}

/**
 * Interactive 3D perspective card with mouse-tracking radial spotlight.
 * Accepts either CSS colors (`rgba(...)`) or semantic preset names (`blue`, `emerald`, etc.).
 */
export function Card3D({
  intensity,
  glowColor = "rgba(56, 189, 248, 0.16)",
  hoverEffect = "tilt",
  className,
  children,
  ...props
}: Card3DProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [transform, setTransform] = useState("perspective(1200px) rotateX(0deg) rotateY(0deg)");
  const [spot, setSpot] = useState({ x: 50, y: 50, opacity: 0 });

  const resolvedGlow = GLOW_PRESETS[glowColor] || glowColor;
  const effectiveIntensity =
    intensity !== undefined ? intensity : hoverEffect === "lift" ? 2 : hoverEffect === "none" ? 0 : 4.5;

  const handleMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = ref.current;
    if (!el || effectiveIntensity === 0) return;
    if (typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }
    const rect = el.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    const rotY = (px - 0.5) * effectiveIntensity * 2;
    const rotX = (0.5 - py) * effectiveIntensity * 2;
    const z = hoverEffect === "lift" ? 6 : 4;
    setTransform(
      `perspective(1200px) rotateX(${rotX.toFixed(2)}deg) rotateY(${rotY.toFixed(2)}deg) translateZ(${z}px)`
    );
    setSpot({ x: px * 100, y: py * 100, opacity: 1 });
  };

  const handleLeave = () => {
    setTransform("perspective(1200px) rotateX(0deg) rotateY(0deg) translateZ(0px)");
    setSpot((s) => ({ ...s, opacity: 0 }));
  };

  return (
    <div
      ref={ref}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      style={{ transform }}
      className={cn(
        "card-3d-surface relative rounded-[20px] overflow-hidden",
        "hover:border-sky-400/30",
        className
      )}
      {...props}
    >
      <div
        className="pointer-events-none absolute inset-0 transition-opacity duration-300"
        style={{
          opacity: spot.opacity,
          background: `radial-gradient(360px circle at ${spot.x}% ${spot.y}%, ${resolvedGlow}, transparent 70%)`,
        }}
      />
      <div className="relative z-10">{children}</div>
    </div>
  );
}
