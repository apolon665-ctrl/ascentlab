"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { flushSync } from "react-dom";

export type AppearanceMode = "original" | "white";

const STORAGE_KEY = "ascentlab:appearance:v1";
const CHANGE_EVENT = "ascentlab-appearance-change";

export function isValidAppearanceMode(value: unknown): value is AppearanceMode {
  return value === "original" || value === "white";
}

function readStoredAppearance(): AppearanceMode {
  if (typeof window === "undefined") return "original";
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === "white" || raw === "beige") return "white";
    return "original";
  } catch {
    return "original";
  }
}

function getServerSnapshot(): AppearanceMode {
  return "original";
}

function subscribeAppearance(listener: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY || e.key === null) listener();
  };
  const onLocal = () => listener();
  window.addEventListener("storage", onStorage);
  window.addEventListener(CHANGE_EVENT, onLocal);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(CHANGE_EVENT, onLocal);
  };
}

function applyAppearanceToDom(mode: AppearanceMode) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.dataset.theme = mode;
  root.classList.toggle("dark", mode === "original");
  root.style.colorScheme = mode === "original" ? "dark" : "light";
}

interface InkSplashState {
  id: number;
  x: number;
  y: number;
  maxRadius: number;
  direction: "to-night" | "to-day";
  fallbackSolid: boolean;
}

interface AppearanceContextValue {
  appearance: AppearanceMode;
  isLightTheme: boolean;
  isNightMode: boolean;
  setAppearance: (mode: AppearanceMode) => void;
  toggleDayNight: (origin?: { x: number; y: number }) => void;
}

const AppearanceContext = createContext<AppearanceContextValue | null>(null);

type ViewTransitionDoc = Document & {
  startViewTransition?: (updateCallback: () => void) => {
    ready: Promise<void>;
    finished: Promise<void>;
  };
};

/**
 * Organic wobbling SVG liquid ink drop wavefront + splashing droplets.
 * Expands from the Day/Night button when turning to Night mode, and
 * retracts in reverse back into the button when turning to Day mode.
 */
function LiquidInkSplashOverlay({ splash }: { splash: InkSplashState }) {
  const diameter = Math.ceil(splash.maxRadius * 2.24);
  const isToNight = splash.direction === "to-night";

  return (
    <div
      key={splash.id}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[99999] overflow-hidden"
    >
      {/* Expanding / Retracting Organic Multi-Lobe Liquid Ink Wavefront */}
      <div
        className={`absolute ${
          splash.fallbackSolid
            ? isToNight
              ? "ascent-ink-fallback-expand"
              : "ascent-ink-fallback-retract"
            : isToNight
              ? "ascent-ink-wave-expand"
              : "ascent-ink-wave-retract"
        }`}
        style={{
          left: splash.x,
          top: splash.y,
          width: diameter,
          height: diameter,
          marginLeft: -diameter / 2,
          marginTop: -diameter / 2,
        }}
      >
        <svg
          viewBox="0 0 400 400"
          className="h-full w-full overflow-visible"
          fill="none"
        >
          <defs>
            <radialGradient id={`ink-body-${splash.id}`} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#0D0916" stopOpacity={splash.fallbackSolid ? "1" : "0"} />
              <stop offset="76%" stopColor="#0D0916" stopOpacity={splash.fallbackSolid ? "0.98" : "0"} />
              <stop offset="87%" stopColor="#1B1033" stopOpacity={splash.fallbackSolid ? "0.98" : "0.78"} />
              <stop offset="93%" stopColor="#5B21B6" stopOpacity="0.92" />
              <stop offset="97%" stopColor="#D946EF" stopOpacity="0.72" />
              <stop offset="100%" stopColor="#0D0916" stopOpacity="0" />
            </radialGradient>
            <radialGradient id={`ink-drop-${splash.id}`} cx="35%" cy="35%" r="65%">
              <stop offset="0%" stopColor="#A855F7" stopOpacity="0.95" />
              <stop offset="45%" stopColor="#2E1065" stopOpacity="0.95" />
              <stop offset="100%" stopColor="#0D0916" stopOpacity="0.98" />
            </radialGradient>
          </defs>

          {/* Main Organic Wavy Liquid Ink Blob Contour */}
          <path
            d="M 200,14 C 242,10 278,34 312,56 C 344,76 382,110 386,154 C 390,196 368,236 352,274 C 334,316 310,362 264,378 C 222,392 178,386 134,372 C 92,358 46,326 28,282 C 12,240 20,194 26,150 C 32,104 54,58 96,36 C 132,16 164,18 200,14 Z"
            fill={`url(#ink-body-${splash.id})`}
          />

          {/* Glossy Liquid Edge Rim */}
          <path
            d="M 200,22 C 238,18 274,40 306,62 C 336,82 372,114 376,156 C 380,196 358,234 344,270 C 326,310 304,352 260,368 C 220,382 178,376 138,362 C 98,348 54,318 38,278 C 22,238 30,194 36,152 C 42,108 62,66 102,44 C 136,26 166,26 200,22 Z"
            stroke="#C084FC"
            strokeOpacity="0.45"
            strokeWidth="2.5"
          />

          {/* Splashing Satellite Ink Droplets around the liquid perimeter */}
          <circle cx="348" cy="68" r="7.5" fill={`url(#ink-drop-${splash.id})`} />
          <circle cx="386" cy="212" r="6" fill={`url(#ink-drop-${splash.id})`} />
          <circle cx="318" cy="346" r="8.5" fill={`url(#ink-drop-${splash.id})`} />
          <circle cx="152" cy="388" r="6.5" fill={`url(#ink-drop-${splash.id})`} />
          <circle cx="28" cy="306" r="7" fill={`url(#ink-drop-${splash.id})`} />
          <circle cx="18" cy="134" r="5.5" fill={`url(#ink-drop-${splash.id})`} />
          <circle cx="104" cy="22" r="6.5" fill={`url(#ink-drop-${splash.id})`} />
          <circle cx="274" cy="20" r="5" fill={`url(#ink-drop-${splash.id})`} />
        </svg>
      </div>

      {/* Initial Ink Drop Impact Ripple right at the Toggle Button */}
      <div
        className={`absolute rounded-full ${
          isToNight ? "ascent-ink-impact-out" : "ascent-ink-impact-in"
        }`}
        style={{
          left: splash.x - 42,
          top: splash.y - 42,
          width: 84,
          height: 84,
          background: isToNight
            ? "radial-gradient(circle, rgba(13,9,22,0.95) 0%, rgba(124,58,237,0.75) 55%, rgba(217,70,239,0) 75%)"
            : "radial-gradient(circle, rgba(255,255,255,0.95) 0%, rgba(196,181,253,0.7) 52%, rgba(124,58,237,0) 76%)",
        }}
      />
    </div>
  );
}

export function AppearanceProvider({ children }: { children: ReactNode }) {
  const appearance = useSyncExternalStore(
    subscribeAppearance,
    readStoredAppearance,
    getServerSnapshot,
  );
  const [inkSplash, setInkSplash] = useState<InkSplashState | null>(null);
  const animatingRef = useRef(false);
  const splashCounterRef = useRef(0);
  const cleanupTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    applyAppearanceToDom(appearance);
  }, [appearance]);

  useEffect(() => {
    return () => {
      if (cleanupTimerRef.current) clearTimeout(cleanupTimerRef.current);
    };
  }, []);

  const setAppearance = useCallback((mode: AppearanceMode) => {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(STORAGE_KEY, mode);
    } catch {
      // Non-fatal if storage is blocked
    }
    applyAppearanceToDom(mode);
    window.dispatchEvent(new Event(CHANGE_EVENT));
  }, []);

  const toggleDayNight = useCallback(
    (origin?: { x: number; y: number }) => {
      if (typeof window === "undefined") return;
      if (animatingRef.current) return;

      const nextMode: AppearanceMode =
        appearance === "original" ? "white" : "original";
      const direction: "to-night" | "to-day" =
        nextMode === "original" ? "to-night" : "to-day";

      const reduced = window.matchMedia?.(
        "(prefers-reduced-motion: reduce)",
      ).matches;

      if (reduced) {
        setAppearance(nextMode);
        return;
      }

      const x = Math.round(origin?.x ?? 120);
      const y = Math.round(origin?.y ?? 64);
      const maxRadius = Math.ceil(
        Math.hypot(
          Math.max(x, window.innerWidth - x),
          Math.max(y, window.innerHeight - y),
        ) + 40,
      );

      animatingRef.current = true;
      splashCounterRef.current += 1;
      const splashId = splashCounterRef.current;

      const root = document.documentElement;
      root.style.setProperty("--ink-x", `${x}px`);
      root.style.setProperty("--ink-y", `${y}px`);
      root.style.setProperty("--ink-r", `${maxRadius}px`);
      root.dataset.inkTransition = direction;

      const vtDoc = document as ViewTransitionDoc;
      if (typeof vtDoc.startViewTransition === "function") {
        setInkSplash({
          id: splashId,
          x,
          y,
          maxRadius,
          direction,
          fallbackSolid: false,
        });

        const transition = vtDoc.startViewTransition(() => {
          flushSync(() => {
            setAppearance(nextMode);
          });
        });

        void transition.finished.finally(() => {
          delete root.dataset.inkTransition;
          setInkSplash(null);
          animatingRef.current = false;
        });
        return;
      }

      // Smooth fallback for browsers without native View Transitions API
      setInkSplash({
        id: splashId,
        x,
        y,
        maxRadius,
        direction,
        fallbackSolid: true,
      });

      const swapDelay = direction === "to-night" ? 360 : 220;
      const totalDuration = 760;

      setTimeout(() => {
        setAppearance(nextMode);
      }, swapDelay);

      if (cleanupTimerRef.current) clearTimeout(cleanupTimerRef.current);
      cleanupTimerRef.current = setTimeout(() => {
        delete root.dataset.inkTransition;
        setInkSplash(null);
        animatingRef.current = false;
      }, totalDuration);
    },
    [appearance, setAppearance],
  );

  const value = useMemo<AppearanceContextValue>(
    () => ({
      appearance,
      isLightTheme: appearance === "white",
      isNightMode: appearance === "original",
      setAppearance,
      toggleDayNight,
    }),
    [appearance, setAppearance, toggleDayNight],
  );

  return (
    <AppearanceContext.Provider value={value}>
      {children}
      {inkSplash && <LiquidInkSplashOverlay splash={inkSplash} />}
    </AppearanceContext.Provider>
  );
}

export function useAppearance(): AppearanceContextValue {
  const ctx = useContext(AppearanceContext);
  if (!ctx) {
    return {
      appearance: "original",
      isLightTheme: false,
      isNightMode: true,
      setAppearance: () => {},
      toggleDayNight: () => {},
    };
  }
  return ctx;
}
