"use client";

import * as React from "react";
import * as SelectPrimitive from "@radix-ui/react-select";
import { Check, ChevronDown, ChevronUp } from "lucide-react";
import { cn } from "@/app/lib/utils";

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SelectProps {
  options: SelectOption[];
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  onChange?: (e: { target: { value: string } }) => void;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  id?: string;
  name?: string;
  "aria-label"?: string;
}

const EMPTY_SENTINEL = "__outflo_empty__";

/**
 * Global frosted-glass Radix Select portal replacing native OS `<select>` popups.
 * Preserves backwards compatibility with `{ options, value, onChange }` callers.
 */
const Select = React.forwardRef<HTMLButtonElement, SelectProps>(
  (
    {
      className,
      options,
      value,
      defaultValue,
      onValueChange,
      onChange,
      placeholder = "Select an option...",
      disabled = false,
      id,
      name,
      "aria-label": ariaLabel,
    },
    ref
  ) => {
    const normalizeIn = (v?: string) => (v === "" ? EMPTY_SENTINEL : v);
    const normalizeOut = (v: string) => (v === EMPTY_SENTINEL ? "" : v);

    const handleChange = (nextVal: string) => {
      const actual = normalizeOut(nextVal);
      onValueChange?.(actual);
      onChange?.({ target: { value: actual } });
    };

    const selectedLabel = options.find((o) => o.value === (value ?? ""))?.label;

    return (
      <SelectPrimitive.Root
        value={value !== undefined ? normalizeIn(value) : undefined}
        defaultValue={defaultValue !== undefined ? normalizeIn(defaultValue) : undefined}
        onValueChange={handleChange}
        disabled={disabled}
        name={name}
      >
        <SelectPrimitive.Trigger
          ref={ref}
          id={id}
          aria-label={ariaLabel || placeholder}
          className={cn(
            "flex h-11 w-full items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#090d18]/90 px-3.5 py-2 text-sm text-white",
            "shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] transition-colors duration-150",
            "hover:border-sky-400/40 hover:bg-[#0f172a]/90 focus:outline-none focus:ring-2 focus:ring-sky-500/35 focus:border-sky-400/60",
            "disabled:cursor-not-allowed disabled:opacity-50",
            className
          )}
        >
          <span className={cn("truncate", !selectedLabel && "text-slate-400")}>
            <SelectPrimitive.Value placeholder={placeholder}>
              {selectedLabel || placeholder}
            </SelectPrimitive.Value>
          </span>
          <SelectPrimitive.Icon asChild>
            <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" />
          </SelectPrimitive.Icon>
        </SelectPrimitive.Trigger>

        <SelectPrimitive.Portal>
          <SelectPrimitive.Content
            position="popper"
            sideOffset={6}
            className={cn(
              "relative z-[250] max-h-72 min-w-[var(--radix-select-trigger-width)] overflow-hidden rounded-xl",
              "border border-white/10 bg-[#0b101e]/95 text-slate-100 backdrop-blur-2xl",
              "shadow-[0_24px_48px_-12px_rgba(0,0,0,0.85),0_0_30px_rgba(37,99,235,0.2)]",
              "data-[state=open]:animate-scale-in"
            )}
          >
            <SelectPrimitive.ScrollUpButton className="flex cursor-default items-center justify-center py-1 text-slate-400">
              <ChevronUp className="h-4 w-4" />
            </SelectPrimitive.ScrollUpButton>
            <SelectPrimitive.Viewport className="p-1.5">
              {options.map((opt) => {
                const itemVal = opt.value === "" ? EMPTY_SENTINEL : opt.value;
                return (
                  <SelectPrimitive.Item
                    key={itemVal}
                    value={itemVal}
                    disabled={opt.disabled}
                    className={cn(
                      "relative flex w-full cursor-pointer select-none items-center rounded-lg py-2 pl-8 pr-3 text-sm outline-none transition-colors",
                      "text-slate-200 focus:bg-sky-500/20 focus:text-white data-[state=checked]:bg-gradient-to-r data-[state=checked]:from-[#2563eb]/25 data-[state=checked]:to-[#059669]/25 data-[state=checked]:text-sky-200",
                      "data-[disabled]:pointer-events-none data-[disabled]:opacity-40"
                    )}
                  >
                    <span className="absolute left-2.5 flex h-3.5 w-3.5 items-center justify-center">
                      <SelectPrimitive.ItemIndicator>
                        <Check className="h-4 w-4 text-emerald-400" />
                      </SelectPrimitive.ItemIndicator>
                    </span>
                    <SelectPrimitive.ItemText>{opt.label}</SelectPrimitive.ItemText>
                  </SelectPrimitive.Item>
                );
              })}
            </SelectPrimitive.Viewport>
            <SelectPrimitive.ScrollDownButton className="flex cursor-default items-center justify-center py-1 text-slate-400">
              <ChevronDown className="h-4 w-4" />
            </SelectPrimitive.ScrollDownButton>
          </SelectPrimitive.Content>
        </SelectPrimitive.Portal>
      </SelectPrimitive.Root>
    );
  }
);
Select.displayName = "Select";

export { Select };
