"use client";

import { useEffect, useId, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { AlertTriangle } from "lucide-react";
import type { FlaggedJargonItem } from "@/lib/types";
import {
  SMOOTH_EASE,
  SNAPPY_SPRING,
} from "@/components/motion/MotionPrimitives";

interface JargonHighlightedTextProps {
  text: string;
  flaggedJargon?: FlaggedJargonItem[];
}

interface TextSegment {
  type: "plain" | "jargon";
  text: string;
  item?: FlaggedJargonItem;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function segmentTextWithJargon(
  text: string,
  flagged: FlaggedJargonItem[],
): { segments: TextSegment[]; unmatched: FlaggedJargonItem[] } {
  if (!flagged.length) {
    return { segments: [{ type: "plain", text }], unmatched: [] };
  }

  const sorted = [...flagged].sort((a, b) => b.term.length - a.term.length);
  const matchedTerms = new Set<string>();

  type MatchSpan = { start: number; end: number; item: FlaggedJargonItem };
  const spans: MatchSpan[] = [];

  for (const item of sorted) {
    const cleanTerm = item.term.trim();
    if (!cleanTerm) continue;
    const regex = new RegExp(escapeRegExp(cleanTerm), "gi");
    let match: RegExpExecArray | null = regex.exec(text);
    while (match) {
      const start = match.index;
      const end = start + match[0].length;
      const overlaps = spans.some(
        (existing) => !(end <= existing.start || start >= existing.end),
      );
      if (!overlaps) {
        spans.push({ start, end, item });
        matchedTerms.add(item.term.toLowerCase());
      }
      match = regex.exec(text);
    }
  }

  spans.sort((a, b) => a.start - b.start);

  const segments: TextSegment[] = [];
  let cursor = 0;
  for (const span of spans) {
    if (span.start > cursor) {
      segments.push({ type: "plain", text: text.slice(cursor, span.start) });
    }
    segments.push({
      type: "jargon",
      text: text.slice(span.start, span.end),
      item: span.item,
    });
    cursor = span.end;
  }
  if (cursor < text.length) {
    segments.push({ type: "plain", text: text.slice(cursor) });
  }

  const unmatched = flagged.filter(
    (item) => !matchedTerms.has(item.term.toLowerCase()),
  );

  return { segments, unmatched };
}

function JargonPill({
  displayText,
  item,
}: {
  displayText: string;
  item: FlaggedJargonItem;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [pinned, setPinned] = useState(false);
  const containerRef = useRef<HTMLSpanElement | null>(null);
  const closeTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const tooltipId = useId();
  const prefersReduced = useReducedMotion();

  useEffect(() => {
    if (!isOpen) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsOpen(false);
        setPinned(false);
      }
    };

    const onPointerDown = (event: PointerEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
        setPinned(false);
      }
    };

    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [isOpen]);

  useEffect(() => {
    return () => {
      if (closeTimeoutRef.current) clearTimeout(closeTimeoutRef.current);
    };
  }, []);

  const scheduleClose = () => {
    if (pinned) return;
    if (closeTimeoutRef.current) clearTimeout(closeTimeoutRef.current);
    closeTimeoutRef.current = setTimeout(() => {
      setIsOpen(false);
    }, 140);
  };

  const cancelClose = () => {
    if (closeTimeoutRef.current) {
      clearTimeout(closeTimeoutRef.current);
      closeTimeoutRef.current = null;
    }
  };

  return (
    <span
      ref={containerRef}
      className="relative inline-block"
      onMouseEnter={() => {
        cancelClose();
        setIsOpen(true);
      }}
      onMouseLeave={scheduleClose}
    >
      <motion.button
        type="button"
        initial={prefersReduced ? false : { scale: 0.92, opacity: 0.85 }}
        animate={{ scale: 1, opacity: 1 }}
        whileTap={prefersReduced ? undefined : { scale: 0.96 }}
        transition={SNAPPY_SPRING}
        aria-expanded={isOpen}
        aria-describedby={isOpen ? tooltipId : undefined}
        onClick={() => {
          setPinned((prev) => {
            const next = !prev;
            setIsOpen(next);
            return next;
          });
        }}
        onFocus={() => {
          cancelClose();
          setIsOpen(true);
        }}
        onBlur={() => {
          if (!pinned) scheduleClose();
        }}
        className="inline cursor-pointer rounded-md border-b-2 border-[#D946EF] bg-[#D946EF]/20 px-1.5 py-0.5 font-medium text-[#F5D0FE] transition-colors duration-200 hover:bg-[#D946EF]/32 hover:text-white"
      >
        {displayText}
      </motion.button>

      <AnimatePresence>
        {isOpen && (
          <motion.span
            key="jargon-tooltip"
            id={tooltipId}
            role="tooltip"
            initial={
              prefersReduced ? { opacity: 1, y: 0, scale: 1 } : { opacity: 0, y: 4, scale: 0.96 }
            }
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.96 }}
            transition={{ duration: 0.16, ease: SMOOTH_EASE }}
            onMouseEnter={cancelClose}
            onMouseLeave={scheduleClose}
            className="ascent-glass-strong absolute bottom-full left-1/2 z-40 mb-2 block w-64 -translate-x-1/2 rounded-2xl border border-[#D946EF]/55 p-3 text-left shadow-[0_14px_36px_rgba(0,0,0,0.8)]"
          >
            <span className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#D946EF]">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Unexplained Jargon</span>
            </span>
            <span className="block text-xs font-semibold text-[#F5D0FE]">
              &ldquo;{item.term}&rdquo;
            </span>
            <span className="mt-1 block text-xs leading-relaxed text-[#E9D5FF]">
              {item.reason}
            </span>
          </motion.span>
        )}
      </AnimatePresence>
    </span>
  );
}

export function JargonHighlightedText({
  text,
  flaggedJargon = [],
}: JargonHighlightedTextProps) {
  const { segments, unmatched } = segmentTextWithJargon(text, flaggedJargon);

  return (
    <div>
      <p className="whitespace-pre-wrap text-sm leading-relaxed text-white">
        {segments.map((seg, idx) =>
          seg.type === "jargon" && seg.item ? (
            <JargonPill
              key={`${seg.item.term}-${idx}`}
              displayText={seg.text}
              item={seg.item}
            />
          ) : (
            <span key={idx}>{seg.text}</span>
          ),
        )}
      </p>

      {unmatched.length > 0 && (
        <div className="mt-2 flex flex-wrap items-center gap-1.5 border-t border-[#C084FC]/16 pt-2">
          <span className="text-[11px] font-medium text-[#C4B5FD]">
            Jargon spotted:
          </span>
          {unmatched.map((item, idx) => (
            <JargonPill
              key={`${item.term}-extra-${idx}`}
              displayText={item.term}
              item={item}
            />
          ))}
        </div>
      )}
    </div>
  );
}
