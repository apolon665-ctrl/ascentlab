"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";
import { SMOOTH_EASE } from "@/components/motion/MotionPrimitives";

export type ToastVariant = "success" | "info" | "warning" | "error";

const TOAST_DURATION_MS = 5500;

interface ToastItem {
  id: number;
  variant: ToastVariant;
  message: string;
}

interface ToastContextValue {
  showToast: (message: string, variant?: ToastVariant) => void;
  dismissToast: (id: number) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const nextIdRef = useRef(1);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const prefersReduced = useReducedMotion();

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (message: string, variant: ToastVariant = "info") => {
      const id = nextIdRef.current++;
      setToasts((prev) => [...prev.slice(-2), { id, variant, message }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, TOAST_DURATION_MS);
    },
    [],
  );

  // Promote the toast container into the browser Top Layer via Popover API so
  // notifications remain visible even above <dialog>.showModal() drawers/modals.
  useEffect(() => {
    const el = popoverRef.current as
      | (HTMLDivElement & {
          showPopover?: () => void;
          hidePopover?: () => void;
        })
      | null;
    if (!el || typeof el.showPopover !== "function") return;
    try {
      if (toasts.length > 0) {
        if (!el.matches(":popover-open")) {
          el.showPopover();
        }
      }
    } catch {
      // Fallback to standard fixed z-50 stacking if Popover API throws
    }
  }, [toasts.length]);

  const hidePopoverIfEmpty = () => {
    if (toasts.length > 0) return;
    const el = popoverRef.current as
      | (HTMLDivElement & { hidePopover?: () => void })
      | null;
    if (!el || typeof el.hidePopover !== "function") return;
    try {
      if (el.matches(":popover-open")) {
        el.hidePopover();
      }
    } catch {
      // Ignore
    }
  };

  return (
    <ToastContext.Provider value={{ showToast, dismissToast }}>
      {children}

      {/* Bottom-Right Top-Layer Toast Viewport */}
      <div
        ref={popoverRef}
        popover="manual"
        aria-live="polite"
        aria-label="Notifications"
        className="pointer-events-none fixed inset-auto right-4 bottom-14 z-[100] m-0 flex w-[calc(100vw-2rem)] max-w-sm flex-col gap-2 border-0 bg-transparent p-0 text-inherit shadow-none"
      >
        <AnimatePresence mode="popLayout" onExitComplete={hidePopoverIfEmpty}>
          {toasts.map((toast) => {
            const isError = toast.variant === "error";
            const isSuccess = toast.variant === "success";
            const isWarning = toast.variant === "warning";
            const progressBarClass = isSuccess
              ? "bg-emerald-400"
              : isError
                ? "bg-rose-400"
                : isWarning
                  ? "bg-amber-300"
                  : "bg-gradient-to-r from-[#7C3AED] to-[#D946EF]";

            return (
              <motion.div
                key={toast.id}
                layout
                role={isError ? "alert" : "status"}
                initial={
                  prefersReduced
                    ? { opacity: 0 }
                    : { opacity: 0, x: 24, scale: 0.96 }
                }
                animate={{ opacity: 1, x: 0, scale: 1 }}
                exit={
                  prefersReduced
                    ? { opacity: 0 }
                    : { opacity: 0, x: 24, scale: 0.95 }
                }
                transition={{ duration: 0.24, ease: SMOOTH_EASE }}
                className="pointer-events-auto relative overflow-hidden rounded-xl border border-white/[0.1] bg-[#1a1229]/95 px-3.5 pt-3 pb-3.5 text-xs text-[#F8FAFC] shadow-[0_16px_40px_rgba(0,0,0,0.6)] backdrop-blur-xl"
              >
                <div className="flex items-start gap-2.5">
                  {isSuccess ? (
                    <CheckCircle2
                      className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400"
                      aria-hidden="true"
                    />
                  ) : isError ? (
                    <AlertCircle
                      className="mt-0.5 h-4 w-4 shrink-0 text-rose-400"
                      aria-hidden="true"
                    />
                  ) : isWarning ? (
                    <AlertCircle
                      className="mt-0.5 h-4 w-4 shrink-0 text-amber-300"
                      aria-hidden="true"
                    />
                  ) : (
                    <Info
                      className="mt-0.5 h-4 w-4 shrink-0 text-[#C4B5FD]"
                      aria-hidden="true"
                    />
                  )}

                  <p className="flex-1 leading-relaxed text-[#F8FAFC]">
                    {toast.message}
                  </p>

                  <button
                    type="button"
                    aria-label="Dismiss notification"
                    onClick={() => dismissToast(toast.id)}
                    className="rounded-md p-0.5 text-[#94A3B8] transition-colors hover:bg-white/10 hover:text-white"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>

                {/* Auto-dismiss shrinking progress bar */}
                <motion.span
                  aria-hidden="true"
                  initial={{ scaleX: 1 }}
                  animate={{ scaleX: 0 }}
                  transition={{
                    duration: TOAST_DURATION_MS / 1000,
                    ease: "linear",
                  }}
                  className={`absolute right-0 bottom-0 left-0 h-[2px] origin-left opacity-80 ${progressBarClass}`}
                />
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error("useToast must be used within a ToastProvider.");
  }
  return ctx;
}
