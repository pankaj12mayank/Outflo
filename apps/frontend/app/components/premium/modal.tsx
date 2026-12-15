"use client";

import * as DialogPrimitive from "@radix-ui/react-dialog";
import { forwardRef, HTMLAttributes, ReactNode } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/app/lib/utils";
import { X, Info, AlertTriangle, CheckCircle2, AlertCircle } from "lucide-react";
import { Button } from "./button";

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  children: ReactNode;
  className?: string;
  size?: "sm" | "md" | "lg" | "xl" | "2xl" | "full" | "compact";
  showClose?: boolean;
  closeOnOverlay?: boolean;
  closeOnEscape?: boolean;
  animation?: "scale" | "slide" | "fade" | "flip";
  type?: "default" | "success" | "warning" | "error" | "info";
}

const modalVariants = {
  scale: {
    hidden: { opacity: 0, scale: 0.94, y: 14 },
    visible: { opacity: 1, scale: 1, y: 0 },
    exit: { opacity: 0, scale: 0.94, y: 14 },
  },
  slide: {
    hidden: { opacity: 0, y: -28 },
    visible: { opacity: 1, y: 0 },
    exit: { opacity: 0, y: -28 },
  },
  fade: {
    hidden: { opacity: 0 },
    visible: { opacity: 1 },
    exit: { opacity: 0 },
  },
  flip: {
    hidden: { opacity: 0, rotateX: 16, y: 16 },
    visible: { opacity: 1, rotateX: 0, y: 0 },
    exit: { opacity: 0, rotateX: 16, y: 16 },
  },
};

const Modal = ({
  isOpen,
  onClose,
  children,
  className,
  size = "md",
  showClose = true,
  closeOnOverlay = true,
  closeOnEscape = true,
  animation = "scale",
  type = "default",
}: ModalProps) => {
  const sizes = {
    compact: "max-w-sm",
    sm: "max-w-sm",
    md: "max-w-md",
    lg: "max-w-lg",
    xl: "max-w-xl",
    "2xl": "max-w-2xl",
    full: "max-w-4xl",
  };

  const typeStyles = {
    default: "",
    success: "border-emerald-500/35 shadow-[0_0_60px_rgba(52,211,153,0.16)]",
    warning: "border-amber-500/35 shadow-[0_0_60px_rgba(251,191,36,0.16)]",
    error: "border-rose-500/35 shadow-[0_0_60px_rgba(248,113,113,0.16)]",
    info: "border-sky-500/35 shadow-[0_0_60px_rgba(56,189,248,0.16)]",
  };

  const typeIcons = {
    default: null,
    success: <CheckCircle2 className="w-5 h-5 text-emerald-400" />,
    warning: <AlertTriangle className="w-5 h-5 text-amber-400" />,
    error: <AlertCircle className="w-5 h-5 text-rose-400" />,
    info: <Info className="w-5 h-5 text-sky-400" />,
  };

  return (
    <DialogPrimitive.Root open={isOpen} onOpenChange={(open) => { if (!open) onClose(); }}>
      <AnimatePresence>
        {isOpen && (
          <DialogPrimitive.Portal forceMount>
            <DialogPrimitive.Overlay asChild>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.18 }}
                onClick={closeOnOverlay ? onClose : undefined}
                className="fixed inset-0 z-[190] bg-black/75 backdrop-blur-md"
              />
            </DialogPrimitive.Overlay>

            <div className="fixed inset-0 z-[195] flex items-center justify-center p-4 pointer-events-none">
              <DialogPrimitive.Content
                aria-describedby={undefined}
                onEscapeKeyDown={(e) => {
                  if (!closeOnEscape) e.preventDefault();
                }}
                onInteractOutside={(e) => {
                  if (!closeOnOverlay) e.preventDefault();
                }}
                asChild
              >
                <motion.div
                  initial={modalVariants[animation].hidden}
                  animate={modalVariants[animation].visible}
                  exit={modalVariants[animation].exit}
                  transition={{ duration: 0.16, ease: "easeOut" }}
                  className={cn(
                    "pointer-events-auto relative w-full overflow-hidden rounded-[20px] border border-white/10",
                    "bg-[#0b101e]/95 backdrop-blur-2xl",
                    "shadow-[0_32px_70px_-14px_rgba(0,0,0,0.9),inset_0_1px_0_rgba(255,255,255,0.1)]",
                    sizes[size],
                    typeStyles[type],
                    className
                  )}
                >
                  {type !== "default" && (
                    <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-transparent via-current to-transparent opacity-45" />
                  )}

                  {showClose && (
                    <DialogPrimitive.Close asChild>
                      <button
                        type="button"
                        aria-label="Close modal"
                        className="absolute right-4 top-4 z-10 p-2 rounded-xl text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </DialogPrimitive.Close>
                  )}

                  {typeIcons[type] && (
                    <div className="absolute right-12 top-4 z-10 p-1">{typeIcons[type]}</div>
                  )}

                  {children}
                </motion.div>
              </DialogPrimitive.Content>
            </div>
          </DialogPrimitive.Portal>
        )}
      </AnimatePresence>
    </DialogPrimitive.Root>
  );
};

interface ModalHeaderProps extends HTMLAttributes<HTMLDivElement> {
  icon?: React.ReactNode;
  badge?: React.ReactNode;
}

const ModalHeader = forwardRef<HTMLDivElement, ModalHeaderProps>(
  ({ className, icon, badge, children, ...props }, ref) => (
    <div ref={ref} className={cn("px-6 pt-6 pb-4", className)} {...props}>
      <div className="flex items-start gap-4">
        {icon && (
          <div className="p-2.5 rounded-xl bg-indigo-500/15 border border-indigo-500/25 text-indigo-300">
            {icon}
          </div>
        )}
        <div className="flex-1 min-w-0 pr-8">{children}</div>
        {badge && <div>{badge}</div>}
      </div>
    </div>
  )
);
ModalHeader.displayName = "ModalHeader";

interface ModalContentProps extends HTMLAttributes<HTMLDivElement> {
  scrollable?: boolean;
}

const ModalContent = forwardRef<HTMLDivElement, ModalContentProps>(
  ({ className, scrollable = false, children, ...props }, ref) => (
    <div
      ref={ref}
      className={cn("px-6 pb-4", scrollable && "max-h-[62vh] overflow-y-auto", className)}
      {...props}
    >
      {children}
    </div>
  )
);
ModalContent.displayName = "ModalContent";

interface ModalFooterProps extends HTMLAttributes<HTMLDivElement> {
  layout?: "left" | "center" | "right" | "between";
  sticky?: boolean;
}

const ModalFooter = forwardRef<HTMLDivElement, ModalFooterProps>(
  ({ className, layout = "right", sticky = false, children, ...props }, ref) => {
    const layouts = {
      left: "justify-start",
      center: "justify-center",
      right: "justify-end",
      between: "justify-between",
    };

    return (
      <div
        ref={ref}
        className={cn(
          "px-6 py-4 border-t border-white/10 flex gap-3",
          layouts[layout],
          sticky && "sticky bottom-0 bg-[#0b0d15]/95 backdrop-blur-md",
          className
        )}
        {...props}
      >
        {children}
      </div>
    );
  }
);
ModalFooter.displayName = "ModalFooter";

interface ModalTitleProps extends HTMLAttributes<HTMLHeadingElement> {
  as?: "h1" | "h2" | "h3" | "h4";
  description?: string;
}

const ModalTitle = forwardRef<HTMLHeadingElement, ModalTitleProps>(
  ({ className, description, children, ...props }, ref) => (
    <>
      <DialogPrimitive.Title
        ref={ref}
        className={cn("text-lg font-display font-bold text-white", className)}
        {...props}
      >
        {children}
      </DialogPrimitive.Title>
      {description && <p className="text-sm text-slate-400 mt-1">{description}</p>}
    </>
  )
);
ModalTitle.displayName = "ModalTitle";

interface ModalDescriptionProps extends HTMLAttributes<HTMLParagraphElement> {}

const ModalDescription = forwardRef<HTMLParagraphElement, ModalDescriptionProps>(
  ({ className, ...props }, ref) => (
    <DialogPrimitive.Description
      ref={ref}
      className={cn("text-sm text-slate-300 mt-1.5 leading-relaxed", className)}
      {...props}
    />
  )
);
ModalDescription.displayName = "ModalDescription";

interface ConfirmModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  description?: string;
  confirmText?: string;
  cancelText?: string;
  variant?: "default" | "danger" | "warning";
  isLoading?: boolean;
}

function ConfirmModal({
  isOpen,
  onClose,
  onConfirm,
  title,
  description,
  confirmText = "Confirm",
  cancelText = "Cancel",
  variant = "default",
  isLoading = false,
}: ConfirmModalProps) {
  const buttonVariant = variant === "danger" ? "danger" : "primary";

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      size="compact"
      type={variant === "danger" ? "error" : variant === "warning" ? "warning" : "default"}
    >
      <ModalHeader>
        <ModalTitle>{title}</ModalTitle>
        {description && <ModalDescription>{description}</ModalDescription>}
      </ModalHeader>
      <ModalFooter>
        <Button variant="secondary" onClick={onClose} disabled={isLoading}>
          {cancelText}
        </Button>
        <Button
          variant={buttonVariant}
          onClick={onConfirm}
          isLoading={isLoading}
          className={
            variant === "warning"
              ? "bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold"
              : undefined
          }
        >
          {confirmText}
        </Button>
      </ModalFooter>
    </Modal>
  );
}

export {
  Modal,
  ModalHeader,
  ModalContent,
  ModalFooter,
  ModalTitle,
  ModalDescription,
  ConfirmModal,
};

export const Dialog = Modal;
export const DialogContent = ModalContent;
export const DialogHeader = ModalHeader;
export const DialogTitle = ModalTitle;
export const DialogFooter = ModalFooter;
export type {
  ModalProps,
  ModalHeaderProps,
  ModalContentProps,
  ModalFooterProps,
  ModalTitleProps,
  ModalDescriptionProps,
};
