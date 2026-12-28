"use client";

import { useEffect, useRef } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { AlertTriangle, Loader2, X } from "lucide-react";
import { MODAL_CARD_TRANSITION } from "@/components/motion/MotionPrimitives";

interface ConfirmModalProps {
  isOpen: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  isBusy?: boolean;
  onConfirm: () => void | Promise<void>;
  onCancel: () => void;
}

export function ConfirmModal({
  isOpen,
  title,
  description,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  destructive = true,
  isBusy = false,
  onConfirm,
  onCancel,
}: ConfirmModalProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const cardRef = useRef<HTMLDivElement | null>(null);
  const prefersReduced = useReducedMotion();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (isOpen && !dialog.open) {
      dialog.showModal();
    }
  }, [isOpen]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="confirm-modal-title"
      aria-describedby="confirm-modal-desc"
      onCancel={(e) => {
        e.preventDefault();
        if (!isBusy) onCancel();
      }}
      onClick={(e) => {
        if (
          !isBusy &&
          cardRef.current &&
          !cardRef.current.contains(e.target as Node)
        ) {
          onCancel();
        }
      }}
      className="studio-modal"
    >
      <AnimatePresence
        onExitComplete={() => {
          if (dialogRef.current?.open) {
            dialogRef.current.close();
          }
        }}
      >
        {isOpen && (
          <motion.div
            key="confirm-modal-shell"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="flex min-h-full w-full items-center justify-center p-4"
          >
            <motion.div
              ref={cardRef}
              initial={
                prefersReduced
                  ? { opacity: 1, scale: 1, y: 0 }
                  : { opacity: 0, scale: 0.96, y: 8 }
              }
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={
                prefersReduced
                  ? { opacity: 0 }
                  : { opacity: 0, scale: 0.96, y: 6 }
              }
              transition={MODAL_CARD_TRANSITION}
              className="studio-modal-card w-full max-w-md rounded-2xl border border-white/[0.1] bg-[#130D20] p-5 text-[#F8FAFC] shadow-[0_24px_64px_rgba(0,0,0,0.75)]"
            >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${
                    destructive
                      ? "border-rose-500/30 bg-rose-500/10 text-rose-400"
                      : "border-purple-400/25 bg-[#7C3AED]/15 text-[#C4B5FD]"
                  }`}
                >
                  <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                </div>
                <div>
                  <h2
                    id="confirm-modal-title"
                    className="text-sm font-semibold tracking-tight text-[#F8FAFC]"
                  >
                    {title}
                  </h2>
                  <p
                    id="confirm-modal-desc"
                    className="mt-1 text-xs leading-relaxed text-[#94A3B8]"
                  >
                    {description}
                  </p>
                </div>
              </div>

              <button
                type="button"
                disabled={isBusy}
                aria-label="Close confirmation dialog"
                onClick={onCancel}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#94A3B8] transition-colors hover:bg-white/[0.06] hover:text-white disabled:opacity-40"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                autoFocus
                disabled={isBusy}
                onClick={onCancel}
                className="inline-flex min-h-9 items-center justify-center rounded-lg border border-white/[0.08] bg-[#1a1229] px-3.5 py-1.5 text-xs font-medium text-[#F8FAFC] transition-colors hover:border-purple-400/25 disabled:opacity-40"
              >
                {cancelLabel}
              </button>
              <button
                type="button"
                disabled={isBusy}
                onClick={() => void onConfirm()}
                className={`inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all disabled:opacity-50 ${
                  destructive
                    ? "bg-rose-600 text-white hover:bg-rose-500"
                    : "bg-gradient-to-r from-[#7C3AED] to-[#D946EF] text-white hover:brightness-110"
                }`}
              >
                {isBusy && (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                )}
                <span>{confirmLabel}</span>
              </button>
            </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </dialog>
  );
}
