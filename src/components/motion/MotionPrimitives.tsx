"use client";

import {
  useEffect,
  useRef,
  useState,
  type ComponentPropsWithoutRef,
  type MouseEvent,
  type ReactNode,
} from "react";
import {
  animate,
  motion,
  useReducedMotion,
  type HTMLMotionProps,
  type Transition,
  type Variants,
} from "framer-motion";

/**
 * Shared AscentLab Motion Physics (Linear / Vercel / Google dark-mode inspired).
 * Only animates GPU-composited properties (`transform`, `opacity`, `clip-path`).
 */
export const SMOOTH_EASE = [0.22, 1, 0.36, 1] as const;

export const SMOOTH_TRANSITION: Transition = {
  duration: 0.28,
  ease: SMOOTH_EASE,
};

export const FAST_TRANSITION: Transition = {
  duration: 0.22,
  ease: SMOOTH_EASE,
};

export const SNAPPY_SPRING: Transition = {
  type: "spring",
  stiffness: 420,
  damping: 32,
  mass: 0.8,
};

export const GENTLE_SPRING: Transition = {
  type: "spring",
  stiffness: 320,
  damping: 30,
  mass: 0.9,
};

export const MODAL_CARD_TRANSITION: Transition = {
  duration: 0.24,
  ease: SMOOTH_EASE,
};

export const PAGE_TRANSITION_VARIANTS: Variants = {
  hidden: { opacity: 0, y: 10 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.22, ease: SMOOTH_EASE },
  },
};

export function PageTransition({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  const prefersReduced = useReducedMotion();

  return (
    <motion.div
      initial={prefersReduced ? { opacity: 1, y: 0 } : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={
        prefersReduced
          ? { duration: 0.01 }
          : { duration: 0.22, ease: SMOOTH_EASE }
      }
      className={className}
    >
      {children}
    </motion.div>
  );
}

interface StaggerContainerProps extends HTMLMotionProps<"div"> {
  children: ReactNode;
  staggerDelay?: number;
  delayChildren?: number;
}

export function StaggerContainer({
  children,
  staggerDelay = 0.045,
  delayChildren = 0,
  className = "",
  ...rest
}: StaggerContainerProps) {
  const prefersReduced = useReducedMotion();

  const variants: Variants = {
    hidden: {},
    visible: {
      transition: prefersReduced
        ? { staggerChildren: 0, delayChildren: 0 }
        : {
            staggerChildren: staggerDelay,
            delayChildren,
          },
    },
  };

  return (
    <motion.div
      variants={variants}
      initial="hidden"
      animate="visible"
      className={className}
      {...rest}
    >
      {children}
    </motion.div>
  );
}

interface StaggerItemProps extends HTMLMotionProps<"div"> {
  children: ReactNode;
  yOffset?: number;
}

export function StaggerItem({
  children,
  yOffset = 10,
  className = "",
  ...rest
}: StaggerItemProps) {
  const prefersReduced = useReducedMotion();

  const variants: Variants = {
    hidden: prefersReduced ? { opacity: 1, y: 0 } : { opacity: 0, y: yOffset },
    visible: {
      opacity: 1,
      y: 0,
      transition: prefersReduced
        ? { duration: 0.01 }
        : { duration: 0.28, ease: SMOOTH_EASE },
    },
  };

  return (
    <motion.div variants={variants} className={className} {...rest}>
      {children}
    </motion.div>
  );
}

interface AnimatedNumberProps {
  value: number;
  duration?: number;
  className?: string;
  format?: (val: number) => string;
}

/**
 * Smooth count-up / numeric transition that snaps immediately under reduced-motion.
 */
export function AnimatedNumber({
  value,
  duration = 0.75,
  className = "",
  format,
}: AnimatedNumberProps) {
  const prefersReduced = useReducedMotion();
  const safeTarget = Number.isFinite(value) ? Math.round(value) : 0;
  const [displayValue, setDisplayValue] = useState<number>(
    prefersReduced ? safeTarget : 0,
  );
  const previousRef = useRef<number>(prefersReduced ? safeTarget : 0);

  useEffect(() => {
    if (prefersReduced) {
      previousRef.current = safeTarget;
      const raf = requestAnimationFrame(() => setDisplayValue(safeTarget));
      return () => cancelAnimationFrame(raf);
    }

    const from = previousRef.current;
    previousRef.current = safeTarget;
    if (from === safeTarget) {
      const raf = requestAnimationFrame(() => setDisplayValue(safeTarget));
      return () => cancelAnimationFrame(raf);
    }

    const controls = animate(from, safeTarget, {
      duration,
      ease: SMOOTH_EASE,
      onUpdate: (latest) => {
        setDisplayValue(Math.round(latest));
      },
    });
    return () => controls.stop();
  }, [duration, prefersReduced, safeTarget]);

  return (
    <span className={className}>
      {format ? format(displayValue) : displayValue}
    </span>
  );
}

interface InteractiveCardProps extends HTMLMotionProps<"div"> {
  children: ReactNode;
  liftY?: number;
  glowColor?: string;
  enableTap?: boolean;
}

/**
 * Tactile Linear/Vercel card with GPU hover lift, press scale, and restrained cursor shimmer.
 */
export function InteractiveCard({
  children,
  liftY = -2,
  glowColor = "rgba(217, 70, 239, 0.14)",
  enableTap = true,
  className = "",
  onMouseMove,
  onMouseLeave,
  ...rest
}: InteractiveCardProps) {
  const prefersReduced = useReducedMotion();
  const overlayRef = useRef<HTMLSpanElement | null>(null);

  const handleMouseMove = (e: MouseEvent<HTMLDivElement>) => {
    onMouseMove?.(e);
    if (prefersReduced || !overlayRef.current) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    overlayRef.current.style.opacity = "1";
    overlayRef.current.style.background = `radial-gradient(220px circle at ${x}px ${y}px, ${glowColor}, transparent 72%)`;
  };

  const handleMouseLeave = (e: MouseEvent<HTMLDivElement>) => {
    onMouseLeave?.(e);
    if (overlayRef.current) {
      overlayRef.current.style.opacity = "0";
    }
  };

  return (
    <motion.div
      whileHover={prefersReduced ? undefined : { y: liftY }}
      whileTap={prefersReduced || !enableTap ? undefined : { scale: 0.985 }}
      transition={SNAPPY_SPRING}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className={`relative overflow-hidden ${className}`}
      {...rest}
    >
      <span
        ref={overlayRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0 opacity-0 transition-opacity duration-200"
      />
      <div className="relative z-10 h-full w-full">{children}</div>
    </motion.div>
  );
}

interface CursorGlowButtonProps
  extends Omit<HTMLMotionProps<"button">, "children"> {
  children: ReactNode;
  liftY?: number;
  glowColor?: string;
}

/**
 * Interactive button-card (ideal for AI Persona cards) with hover lift, tap press,
 * and subtle radial cursor-follow highlight.
 */
export function CursorGlowButton({
  children,
  liftY = -3,
  glowColor = "rgba(217, 70, 239, 0.16)",
  className = "",
  disabled,
  onMouseMove,
  onMouseLeave,
  ...rest
}: CursorGlowButtonProps) {
  const prefersReduced = useReducedMotion();
  const glowRef = useRef<HTMLSpanElement | null>(null);

  const handleMouseMove = (e: MouseEvent<HTMLButtonElement>) => {
    onMouseMove?.(e);
    if (prefersReduced || disabled || !glowRef.current) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    glowRef.current.style.opacity = "1";
    glowRef.current.style.background = `radial-gradient(200px circle at ${x}px ${y}px, ${glowColor}, transparent 72%)`;
  };

  const handleMouseLeave = (e: MouseEvent<HTMLButtonElement>) => {
    onMouseLeave?.(e);
    if (glowRef.current) {
      glowRef.current.style.opacity = "0";
    }
  };

  return (
    <motion.button
      disabled={disabled}
      whileHover={prefersReduced || disabled ? undefined : { y: liftY }}
      whileTap={prefersReduced || disabled ? undefined : { scale: 0.98 }}
      transition={SNAPPY_SPRING}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className={`relative overflow-hidden ${className}`}
      {...rest}
    >
      <span
        ref={glowRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0 opacity-0 transition-opacity duration-200"
      />
      {children}
    </motion.button>
  );
}

export type MotionButtonProps = ComponentPropsWithoutRef<typeof motion.button>;
