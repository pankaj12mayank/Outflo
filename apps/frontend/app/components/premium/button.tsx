"use client";

import { forwardRef } from "react";
import { motion, HTMLMotionProps } from "framer-motion";
import { cn } from "@/app/lib/utils";

interface ButtonProps extends Omit<HTMLMotionProps<"button">, "children"> {
  variant?: "primary" | "secondary" | "ghost" | "outline" | "glow" | "glow-green" | "danger";
  size?: "sm" | "md" | "lg" | "xl" | "icon";
  children: React.ReactNode;
  isLoading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant = "primary",
      size = "md",
      children,
      isLoading = false,
      leftIcon,
      rightIcon,
      disabled,
      ...props
    },
    ref
  ) => {
    const baseStyles =
      "relative inline-flex items-center justify-center font-semibold transition-[background-color,border-color,box-shadow,opacity] duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#05060b] disabled:opacity-50 disabled:cursor-not-allowed";

    const variants = {
      primary:
        "bg-gradient-to-r from-[#6d28d9] to-[#7c3aed] text-white shadow-[0_6px_24px_rgba(109,40,217,0.42),inset_0_1px_0_rgba(255,255,255,0.22)] hover:from-[#7c3aed] hover:to-[#8b5cf6]",
      secondary:
        "bg-[#121524] text-slate-100 border border-white/10 hover:bg-[#191d32] hover:border-white/20",
      ghost:
        "bg-transparent text-slate-300 hover:bg-white/[0.06] hover:text-white",
      outline:
        "bg-white/[0.02] border border-white/12 text-slate-100 hover:bg-white/[0.06] hover:border-violet-400/35",
      glow:
        "bg-gradient-to-r from-[#6d28d9] via-[#7c3aed] to-[#8b5cf6] text-white shadow-[0_8px_32px_rgba(124,58,237,0.48),inset_0_1px_0_rgba(255,255,255,0.25)] hover:shadow-[0_12px_42px_rgba(139,92,246,0.6)]",
      "glow-green":
        "bg-gradient-to-r from-emerald-600 to-emerald-500 text-white shadow-[0_8px_30px_rgba(16,185,129,0.4)] hover:shadow-[0_12px_40px_rgba(16,185,129,0.55)]",
      danger:
        "bg-gradient-to-r from-rose-600 to-red-600 text-white shadow-[0_6px_22px_rgba(225,29,72,0.38)] hover:from-rose-500 hover:to-red-500",
    };

    const sizes = {
      sm: "h-8 px-3 text-xs rounded-lg gap-1.5",
      md: "h-10 px-4 text-sm rounded-xl gap-2",
      lg: "h-12 px-6 text-base rounded-xl gap-2",
      xl: "h-14 px-8 text-lg rounded-2xl gap-3",
      icon: "h-10 w-10 rounded-xl",
    };

    return (
      <motion.button
        ref={ref}
        className={cn(baseStyles, variants[variant], sizes[size], className)}
        disabled={disabled || isLoading}
        whileHover={disabled || isLoading ? undefined : { y: -1, scale: 1.015 }}
        whileTap={disabled || isLoading ? undefined : { scale: 0.975 }}
        transition={{ type: "spring", stiffness: 420, damping: 28 }}
        {...props}
      >
        {isLoading ? (
          <svg className="animate-spin h-4 w-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
          </svg>
        ) : (
          <>
            {leftIcon && <span className="flex-shrink-0">{leftIcon}</span>}
            {children}
            {rightIcon && <span className="flex-shrink-0">{rightIcon}</span>}
          </>
        )}
      </motion.button>
    );
  }
);

Button.displayName = "Button";

export { Button };
export type { ButtonProps };
