import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/app/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center whitespace-nowrap rounded-xl text-sm font-semibold transition-[background-color,border-color,box-shadow,transform,opacity] duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#050508] disabled:pointer-events-none disabled:opacity-50 disabled:cursor-not-allowed active:translate-y-0",
  {
    variants: {
      variant: {
        default:
          "bg-gradient-to-r from-[#2563eb] to-[#059669] text-white border border-white/15 shadow-[0_4px_16px_rgba(37,99,235,0.32),inset_0_1px_0_rgba(255,255,255,0.2)] hover:-translate-y-0.5 hover:shadow-[0_8px_26px_rgba(16,185,129,0.38),inset_0_1px_0_rgba(255,255,255,0.28)]",
        indigo:
          "bg-gradient-to-r from-[#4f46e5] to-[#6366f1] text-white border border-indigo-400/30 shadow-[0_4px_18px_rgba(79,70,229,0.38)] hover:-translate-y-0.5 hover:from-[#6366f1] hover:to-[#818cf8]",
        capsule:
          "rounded-full bg-[#0f172a]/70 border border-indigo-500/45 text-slate-100 backdrop-blur-md shadow-[0_4px_12px_rgba(0,0,0,0.25)] hover:bg-[#1e293b]/80 hover:border-sky-400/50",
        destructive:
          "bg-gradient-to-r from-rose-600 to-red-600 text-white shadow-[0_6px_20px_rgba(225,29,72,0.35),inset_0_1px_0_rgba(255,255,255,0.18)] hover:from-rose-500 hover:to-red-500",
        outline:
          "border border-white/10 bg-[#0f172a]/55 text-slate-100 hover:bg-[#1e293b]/70 hover:border-sky-400/35",
        secondary:
          "bg-[#0f172a]/85 border border-white/10 text-slate-100 hover:bg-[#1e293b] hover:border-white/20",
        ghost:
          "text-slate-300 hover:text-white hover:bg-white/[0.06]",
        link: "text-sky-400 underline-offset-4 hover:underline hover:text-emerald-300",
        success:
          "bg-gradient-to-r from-emerald-600 to-emerald-500 text-white shadow-[0_6px_24px_rgba(16,185,129,0.35)] hover:from-emerald-500 hover:to-emerald-400",
        warning:
          "bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 font-semibold hover:from-amber-400 hover:to-orange-400",
        glass:
          "bg-[#0f172a]/60 backdrop-blur-xl border border-white/10 text-white hover:bg-[#1e293b]/70 hover:border-sky-400/35",
      },
      size: {
        default: "h-10 px-4 py-2 gap-2",
        sm: "h-8 px-3 text-xs gap-1.5",
        lg: "h-12 px-6 text-base gap-2",
        xl: "h-14 px-8 text-lg gap-2.5",
        icon: "h-10 w-10",
        "icon-sm": "h-8 w-8",
        "icon-lg": "h-12 w-12",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return <Comp className={cn(buttonVariants({ variant, size, className }))} ref={ref} {...props} />;
  }
);
Button.displayName = "Button";

export { Button, buttonVariants };
