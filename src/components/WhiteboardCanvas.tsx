"use client";

import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react";
import {
  Check,
  Contrast,
  Eraser,
  Eye,
  FileDown,
  Grid3X3,
  ImagePlus,
  Pen,
  Redo2,
  Trash2,
  Undo2,
  X,
} from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { STUDIO_CONFIG } from "@/config/studioConfig";
import { useAppearance, type AppearanceMode } from "@/context/AppearanceContext";
import {
  SMOOTH_EASE,
  SNAPPY_SPRING,
} from "@/components/motion/MotionPrimitives";
import { ProBadge } from "./ProBadge";

type ToolMode = "pen" | "eraser";
type BrushSizeKey = "thin" | "medium" | "thick";

interface Point {
  x: number;
  y: number;
}

interface Stroke {
  tool: ToolMode;
  color: string;
  width: number;
  points: Point[];
}

export interface WhiteboardHandle {
  captureWhiteboardSnapshot: () => string | null;
  captureWhiteboardThumbnail: () => string | null;
  captureWhiteboardDataUrl: () => string | null;
  triggerSyncFeedback: () => void;
  clear: () => void;
  hasContent: () => boolean;
}

interface WhiteboardCanvasProps {
  topic: string;
  showDotGrid?: boolean;
  onToggleDotGrid?: (next: boolean) => void;
  onStrokeCountChange?: (count: number) => void;
  canUploadPhoto?: boolean;
  onLockedPhotoUpload?: () => void;
  canExportPdf?: boolean;
  onExportPdf?: () => void;
}

const STROKE_COLORS = STUDIO_CONFIG.whiteboard.strokeColors;

const BRUSH_SIZES: Record<
  BrushSizeKey,
  { label: string; penWidth: number; eraserWidth: number; dotPx: number }
> = {
  thin: { label: "Thin", penWidth: 2.5, eraserWidth: 16, dotPx: 6 },
  medium: { label: "Medium", penWidth: 5, eraserWidth: 26, dotPx: 10 },
  thick: { label: "Thick", penWidth: 10, eraserWidth: 40, dotPx: 15 },
};

const MAX_HISTORY_STEPS = STUDIO_CONFIG.whiteboard.maxHistorySteps;

function getCanvasPalette(appearance: AppearanceMode): {
  bg: string;
  dotGrid: string;
  primaryInk: string;
  skyInk: string;
} {
  if (appearance === "white") {
    return {
      bg: "#FFFFFF",
      dotGrid: "rgba(17, 13, 31, 0.13)",
      primaryInk: "#110D1F",
      skyInk: "#0284C7",
    };
  }
  return {
    bg: STUDIO_CONFIG.whiteboard.canvasBackground,
    dotGrid: STUDIO_CONFIG.whiteboard.dotGridColor,
    primaryInk: "#FFFFFF",
    skyInk: "#38BDF8",
  };
}

function drawStrokeOnContext(
  ctx: CanvasRenderingContext2D,
  stroke: Stroke,
  primaryInk: string,
  skyInk: string,
) {
  if (stroke.points.length === 0) return;

  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.lineWidth = stroke.width;

  if (stroke.tool === "eraser") {
    ctx.globalCompositeOperation = "destination-out";
    ctx.strokeStyle = "rgba(0,0,0,1)";
    ctx.fillStyle = "rgba(0,0,0,1)";
  } else {
    ctx.globalCompositeOperation = "source-over";
    const upper = stroke.color.toUpperCase();
    const resolvedColor =
      upper === "#FFFFFF"
        ? primaryInk
        : upper === "#38BDF8"
          ? skyInk
          : stroke.color;
    ctx.strokeStyle = resolvedColor;
    ctx.fillStyle = resolvedColor;
  }

  const pts = stroke.points;
  if (pts.length === 1) {
    ctx.beginPath();
    ctx.arc(pts[0].x, pts[0].y, stroke.width / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);

  for (let i = 1; i < pts.length - 1; i += 1) {
    const midX = (pts[i].x + pts[i + 1].x) / 2;
    const midY = (pts[i].y + pts[i + 1].y) / 2;
    ctx.quadraticCurveTo(pts[i].x, pts[i].y, midX, midY);
  }

  const last = pts[pts.length - 1];
  ctx.lineTo(last.x, last.y);
  ctx.stroke();
  ctx.restore();
}

export const WhiteboardCanvas = forwardRef<
  WhiteboardHandle,
  WhiteboardCanvasProps
>(function WhiteboardCanvas(
  {
    topic,
    showDotGrid: controlledDotGrid,
    onToggleDotGrid,
    onStrokeCountChange,
    canUploadPhoto = false,
    onLockedPhotoUpload,
    canExportPdf = false,
    onExportPdf,
  },
  ref,
) {
  const { appearance } = useAppearance();
  const canvasPalette = getCanvasPalette(appearance);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const toolbarRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const uploadedBgImgRef = useRef<HTMLImageElement | null>(null);

  const [tool, setTool] = useState<ToolMode>("pen");
  const [color, setColor] = useState<string>(STROKE_COLORS[0].hex);
  const [brushSize, setBrushSize] = useState<BrushSizeKey>("medium");
  const [internalDotGrid, setInternalDotGrid] = useState(true);
  const [statusAnnouncement, setStatusAnnouncement] = useState("");
  const [uploadedBgUrl, setUploadedBgUrl] = useState<string | null>(null);
  const [uploadedBgName, setUploadedBgName] = useState<string | null>(null);
  const [dimUploadedPhoto, setDimUploadedPhoto] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);
  const [syncPulseId, setSyncPulseId] = useState(0);
  const [showSyncedPill, setShowSyncedPill] = useState(false);

  const prefersReduced = useReducedMotion();
  const syncPillTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const triggerSyncFeedback = useCallback(() => {
    setSyncPulseId((n) => n + 1);
    setShowSyncedPill(true);
    if (syncPillTimerRef.current) clearTimeout(syncPillTimerRef.current);
    syncPillTimerRef.current = setTimeout(() => {
      setShowSyncedPill(false);
    }, 1650);
  }, []);

  useEffect(() => {
    return () => {
      if (syncPillTimerRef.current) clearTimeout(syncPillTimerRef.current);
    };
  }, []);

  const showDotGrid =
    typeof controlledDotGrid === "boolean"
      ? controlledDotGrid
      : internalDotGrid;

  const handleToggleGrid = () => {
    const next = !showDotGrid;
    if (onToggleDotGrid) {
      onToggleDotGrid(next);
    } else {
      setInternalDotGrid(next);
    }
  };

  const historyRef = useRef<Stroke[][]>([[]]);
  const historyIndexRef = useRef<number>(0);
  const activeStrokeRef = useRef<Stroke | null>(null);
  const activePointerIdRef = useRef<number | null>(null);

  const [historyMeta, setHistoryMeta] = useState({
    index: 0,
    length: 1,
    strokeCount: 0,
  });

  const canvasSizeRef = useRef({ width: 800, height: 600 });

  const getCurrentStrokes = useCallback((): Stroke[] => {
    return historyRef.current[historyIndexRef.current] ?? [];
  }, []);

  const syncHistoryMeta = useCallback(() => {
    const strokes = historyRef.current[historyIndexRef.current] ?? [];
    setHistoryMeta({
      index: historyIndexRef.current,
      length: historyRef.current.length,
      strokeCount: strokes.length,
    });
    onStrokeCountChange?.(strokes.length);
  }, [onStrokeCountChange]);

  const redrawCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const { width, height } = canvasSizeRef.current;
    const dpr = Math.max(window.devicePixelRatio || 1, 1);

    if (
      canvas.width !== Math.round(width * dpr) ||
      canvas.height !== Math.round(height * dpr)
    ) {
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    const committed = getCurrentStrokes();
    for (const stroke of committed) {
      drawStrokeOnContext(
        ctx,
        stroke,
        canvasPalette.primaryInk,
        canvasPalette.skyInk,
      );
    }
    if (activeStrokeRef.current) {
      drawStrokeOnContext(
        ctx,
        activeStrokeRef.current,
        canvasPalette.primaryInk,
        canvasPalette.skyInk,
      );
    }
  }, [canvasPalette.primaryInk, canvasPalette.skyInk, getCurrentStrokes]);

  useEffect(() => {
    redrawCanvas();
  }, [redrawCanvas]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const updateSize = () => {
      const rect = container.getBoundingClientRect();
      if (rect.width < 10 || rect.height < 10) return;
      canvasSizeRef.current = { width: rect.width, height: rect.height };
      redrawCanvas();
    };

    updateSize();

    const observer = new ResizeObserver(() => {
      updateSize();
    });
    observer.observe(container);
    window.addEventListener("resize", updateSize);

    return () => {
      observer.disconnect();
      window.removeEventListener("resize", updateSize);
    };
  }, [redrawCanvas]);

  const commitHistoryState = useCallback(
    (nextStrokes: Stroke[]) => {
      const sliced = historyRef.current.slice(0, historyIndexRef.current + 1);
      sliced.push(nextStrokes);

      if (sliced.length > MAX_HISTORY_STEPS + 1) {
        sliced.shift();
      }

      historyRef.current = sliced;
      historyIndexRef.current = sliced.length - 1;
      syncHistoryMeta();
      redrawCanvas();
    },
    [redrawCanvas, syncHistoryMeta],
  );

  const handleUndo = useCallback(() => {
    if (historyIndexRef.current <= 0) return;
    historyIndexRef.current -= 1;
    syncHistoryMeta();
    redrawCanvas();
    setStatusAnnouncement("Undid last stroke");
  }, [redrawCanvas, syncHistoryMeta]);

  const handleRedo = useCallback(() => {
    if (historyIndexRef.current >= historyRef.current.length - 1) return;
    historyIndexRef.current += 1;
    syncHistoryMeta();
    redrawCanvas();
    setStatusAnnouncement("Redid stroke");
  }, [redrawCanvas, syncHistoryMeta]);

  const handleClear = useCallback(() => {
    const current = getCurrentStrokes();
    if (current.length === 0 && !uploadedBgUrl) return;
    if (current.length > 0) {
      commitHistoryState([]);
    }
    if (uploadedBgUrl) {
      uploadedBgImgRef.current = null;
      setUploadedBgUrl(null);
      setUploadedBgName(null);
    }
    setStatusAnnouncement("Whiteboard cleared");
  }, [commitHistoryState, getCurrentStrokes, uploadedBgUrl]);

  const loadPhotoFile = useCallback((file: File | null | undefined) => {
    if (!file || !file.type.startsWith("image/")) return;
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === "string" ? reader.result : null;
      if (!result) return;
      const img = new Image();
      img.onload = () => {
        uploadedBgImgRef.current = img;
        setUploadedBgUrl(result);
        setUploadedBgName(file.name);
        setStatusAnnouncement(`Uploaded diagram ${file.name} onto whiteboard`);
      };
      img.src = result;
    };
    reader.readAsDataURL(file);
  }, []);

  const handlePhotoFileChange = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      event.target.value = "";
      loadPhotoFile(file);
    },
    [loadPhotoFile],
  );

  const handleDragOver = (event: React.DragEvent<HTMLDivElement>) => {
    if (event.dataTransfer.types.includes("Files")) {
      event.preventDefault();
      if (!isDragOver) setIsDragOver(true);
    }
  };

  const handleDragLeave = () => {
    if (isDragOver) setIsDragOver(false);
  };

  const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragOver(false);
    const file = event.dataTransfer.files?.[0];
    if (!file || !file.type.startsWith("image/")) return;
    if (!canUploadPhoto) {
      onLockedPhotoUpload?.();
      return;
    }
    loadPhotoFile(file);
  };

  const handleRemovePhoto = useCallback(() => {
    uploadedBgImgRef.current = null;
    setUploadedBgUrl(null);
    setUploadedBgName(null);
    setStatusAnnouncement("Removed uploaded diagram photo");
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const isEditingText =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable);
      if (isEditingText) return;

      const mod = event.metaKey || event.ctrlKey;
      if (!mod) return;

      const key = event.key.toLowerCase();
      if (key === "z" && !event.shiftKey) {
        event.preventDefault();
        handleUndo();
      } else if (key === "y" || (key === "z" && event.shiftKey)) {
        event.preventDefault();
        handleRedo();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleRedo, handleUndo]);

  useEffect(() => {
    const bar = toolbarRef.current;
    if (!bar) return;
    if ("focusGroup" in HTMLElement.prototype) return;

    const getItems = () =>
      Array.from(bar.querySelectorAll<HTMLButtonElement>("button"));

    const items = getItems();
    items.forEach((btn, idx) => {
      btn.tabIndex = idx === 0 ? 0 : -1;
    });

    const onFocusIn = (e: FocusEvent) => {
      const target = e.target as HTMLButtonElement | null;
      const currentItems = getItems();
      if (target && currentItems.includes(target)) {
        currentItems.forEach((btn) => {
          btn.tabIndex = btn === target ? 0 : -1;
        });
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const currentItems = getItems();
      const idx = currentItems.indexOf(
        document.activeElement as HTMLButtonElement,
      );
      if (idx === -1) return;

      const rtl = getComputedStyle(bar).direction === "rtl";
      let nextIdx: number | null = null;
      if (e.key === "ArrowRight") {
        nextIdx =
          (idx + (rtl ? -1 : 1) + currentItems.length) % currentItems.length;
      } else if (e.key === "ArrowLeft") {
        nextIdx =
          (idx + (rtl ? 1 : -1) + currentItems.length) % currentItems.length;
      } else if (e.key === "Home") {
        nextIdx = 0;
      } else if (e.key === "End") {
        nextIdx = currentItems.length - 1;
      }

      if (nextIdx !== null) {
        e.preventDefault();
        currentItems[nextIdx]?.focus();
      }
    };

    bar.addEventListener("focusin", onFocusIn);
    bar.addEventListener("keydown", onKeyDown);
    return () => {
      bar.removeEventListener("focusin", onFocusIn);
      bar.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  const hasVisiblePenStroke = useCallback((): boolean => {
    const strokes = getCurrentStrokes();
    return (
      Boolean(uploadedBgUrl) ||
      strokes.some((s) => s.tool === "pen" && s.points.length > 0)
    );
  }, [getCurrentStrokes, uploadedBgUrl]);

  const renderCompositeDataUrl = useCallback(
    (maxExportWidth: number, quality: number): string | null => {
      const canvas = canvasRef.current;
      if (!canvas || !hasVisiblePenStroke()) return null;

      const { width, height } = canvasSizeRef.current;
      if (width <= 0 || height <= 0) return null;

      const scale = width > maxExportWidth ? maxExportWidth / width : 1;
      const exportW = Math.max(1, Math.round(width * scale));
      const exportH = Math.max(1, Math.round(height * scale));

      const offscreen = document.createElement("canvas");
      offscreen.width = exportW;
      offscreen.height = exportH;
      const offCtx = offscreen.getContext("2d");
      if (!offCtx) return null;

      offCtx.fillStyle = canvasPalette.bg;
      offCtx.fillRect(0, 0, exportW, exportH);

      // Composite uploaded Pro diagram/notes photo underneath pen strokes
      const bgImg = uploadedBgImgRef.current;
      if (bgImg && bgImg.naturalWidth > 0 && bgImg.naturalHeight > 0) {
        const pad = Math.round(Math.min(exportW, exportH) * 0.06);
        const availW = Math.max(1, exportW - pad * 2);
        const availH = Math.max(1, exportH - pad * 2);
        const ratio = Math.min(
          availW / bgImg.naturalWidth,
          availH / bgImg.naturalHeight,
        );
        const drawW = Math.round(bgImg.naturalWidth * ratio);
        const drawH = Math.round(bgImg.naturalHeight * ratio);
        const drawX = Math.round((exportW - drawW) / 2);
        const drawY = Math.round((exportH - drawH) / 2);
        offCtx.drawImage(bgImg, drawX, drawY, drawW, drawH);
      }

      const strokeLayer = document.createElement("canvas");
      strokeLayer.width = exportW;
      strokeLayer.height = exportH;
      const strokeCtx = strokeLayer.getContext("2d");
      if (!strokeCtx) return null;

      strokeCtx.scale(scale, scale);
      for (const stroke of getCurrentStrokes()) {
        drawStrokeOnContext(
          strokeCtx,
          stroke,
          canvasPalette.primaryInk,
          canvasPalette.skyInk,
        );
      }

      offCtx.drawImage(strokeLayer, 0, 0);
      return offscreen.toDataURL("image/jpeg", quality);
    },
    [
      canvasPalette.bg,
      canvasPalette.primaryInk,
      canvasPalette.skyInk,
      getCurrentStrokes,
      hasVisiblePenStroke,
    ],
  );

  useImperativeHandle(
    ref,
    () => ({
      captureWhiteboardSnapshot: () => {
        const dataUrl = renderCompositeDataUrl(
          STUDIO_CONFIG.whiteboard.aiSnapshotMaxWidthPx,
          STUDIO_CONFIG.whiteboard.aiSnapshotQuality,
        );
        if (!dataUrl) return null;
        triggerSyncFeedback();
        const prefix = "data:image/jpeg;base64,";
        return dataUrl.startsWith(prefix) ? dataUrl.slice(prefix.length) : dataUrl;
      },
      captureWhiteboardDataUrl: () =>
        renderCompositeDataUrl(1280, 0.85),
      triggerSyncFeedback,
      captureWhiteboardThumbnail: () => {
        const maxChars = STUDIO_CONFIG.whiteboard.thumbnailMaxChars;
        const attempts: Array<{ width: number; quality: number }> = [
          {
            width: STUDIO_CONFIG.whiteboard.thumbnailMaxWidthPx,
            quality: STUDIO_CONFIG.whiteboard.thumbnailQuality,
          },
          { width: 420, quality: 0.35 },
          { width: 340, quality: 0.28 },
        ];
        for (const attempt of attempts) {
          const dataUrl = renderCompositeDataUrl(attempt.width, attempt.quality);
          if (!dataUrl) return null;
          if (dataUrl.length <= maxChars) {
            return dataUrl;
          }
        }
        return null;
      },
      clear: () => {
        historyRef.current = [[]];
        historyIndexRef.current = 0;
        activeStrokeRef.current = null;
        uploadedBgImgRef.current = null;
        setUploadedBgUrl(null);
        setUploadedBgName(null);
        syncHistoryMeta();
        redrawCanvas();
      },
      hasContent: () => hasVisiblePenStroke(),
    }),
    [
      hasVisiblePenStroke,
      redrawCanvas,
      renderCompositeDataUrl,
      syncHistoryMeta,
      triggerSyncFeedback,
    ],
  );

  const getRelativePoint = (
    event: React.PointerEvent<HTMLCanvasElement>,
  ): Point => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: event.clientX - rect.left,
      y: event.clientY - rect.top,
    };
  };

  const handlePointerDown = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (event.button !== 0 && event.pointerType === "mouse") return;
    event.preventDefault();

    const canvas = canvasRef.current;
    if (!canvas) return;

    canvas.setPointerCapture(event.pointerId);
    activePointerIdRef.current = event.pointerId;

    const pt = getRelativePoint(event);
    const width =
      tool === "eraser"
        ? BRUSH_SIZES[brushSize].eraserWidth
        : BRUSH_SIZES[brushSize].penWidth;

    activeStrokeRef.current = {
      tool,
      color,
      width,
      points: [pt],
    };
    redrawCanvas();
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (
      activePointerIdRef.current !== event.pointerId ||
      !activeStrokeRef.current
    ) {
      return;
    }

    const pt = getRelativePoint(event);
    const pts = activeStrokeRef.current.points;
    const prev = pts[pts.length - 1];

    const dx = pt.x - prev.x;
    const dy = pt.y - prev.y;
    if (dx * dx + dy * dy < 2.25) return;

    pts.push(pt);
    redrawCanvas();
  };

  const finishStroke = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (
      activePointerIdRef.current !== event.pointerId ||
      !activeStrokeRef.current
    ) {
      return;
    }

    const canvas = canvasRef.current;
    if (canvas && canvas.hasPointerCapture(event.pointerId)) {
      try {
        canvas.releasePointerCapture(event.pointerId);
      } catch {
        // Ignore
      }
    }

    const finished = activeStrokeRef.current;
    activeStrokeRef.current = null;
    activePointerIdRef.current = null;

    const nextStrokes = [...getCurrentStrokes(), finished];
    commitHistoryState(nextStrokes);
  };

  const canUndo = historyMeta.index > 0;
  const canRedo = historyMeta.index < historyMeta.length - 1;
  const canClear = historyMeta.strokeCount > 0 || Boolean(uploadedBgUrl);
  const hasVisibleArt = hasVisiblePenStroke();

  return (
    <section
      aria-label="Interactive Whiteboard"
      className="relative flex h-full min-h-[440px] flex-col overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0D0916] transition-colors"
    >
      {/* Screen-reader live feedback outside toolbar */}
      <p role="status" className="visually-hidden">
        {statusAnnouncement}
      </p>

      {/* Edge-to-Edge Drawing Surface (supports Pro photo drag-and-drop) */}
      <div
        ref={containerRef}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`relative flex-1 overflow-hidden bg-[#0D0916] ${
          isDragOver ? "ring-2 ring-inset ring-[#D946EF]" : ""
        }`}
        style={
          showDotGrid
            ? {
                backgroundColor: canvasPalette.bg,
                backgroundImage: `radial-gradient(${canvasPalette.dotGrid} 1px, transparent 1px)`,
                backgroundSize: "24px 24px",
              }
            : { backgroundColor: canvasPalette.bg }
        }
      >
        {/* Hidden Photo Input for Pro Notes/Diagram Vision Upload */}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handlePhotoFileChange}
          className="hidden"
          aria-hidden="true"
          tabIndex={-1}
        />

        {/* Uploaded Reference Photo Layer (rendered cleanly under pen strokes) */}
        {uploadedBgUrl && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-8 pt-16">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={uploadedBgUrl}
              alt={uploadedBgName || "Uploaded study diagram"}
              className={`max-h-full max-w-full rounded-xl border border-white/[0.12] object-contain shadow-lg transition-opacity ${
                dimUploadedPhoto ? "opacity-45" : "opacity-90"
              }`}
            />
          </div>
        )}

        {isDragOver && (
          <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center bg-[#0D0916]/75 backdrop-blur-sm">
            <div className="rounded-2xl border border-[#D946EF]/60 bg-[#1a1229] px-6 py-4 text-center">
              <p className="text-sm font-semibold text-white">
                Drop handwritten notes or diagram photo
              </p>
              <p className="mt-1 text-xs text-[#C4B5FD]">
                {canUploadPhoto
                  ? "Annotate right over it for Gemini Vision feedback"
                  : "AscentLab Pro feature — drop to preview upgrade"}
              </p>
            </div>
          </div>
        )}

        <canvas
          id="feynman-whiteboard-canvas"
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishStroke}
          onPointerCancel={finishStroke}
          aria-label={
            topic
              ? `Whiteboard drawing surface for ${topic}`
              : "Whiteboard drawing surface"
          }
          className={`relative z-10 block h-full w-full touch-none select-none ${
            tool === "eraser" ? "cursor-cell" : "cursor-crosshair"
          }`}
        />

        {/* "Canvas Sight" 450ms Electric-Orchid Shutter Pulse Overlay (GPU opacity/transform only, never on <canvas>) */}
        <AnimatePresence>
          {syncPulseId > 0 && !prefersReduced && (
            <motion.div
              key={syncPulseId}
              aria-hidden="true"
              initial={{ opacity: 0.9, scale: 0.996 }}
              animate={{ opacity: 0, scale: 1 }}
              transition={{ duration: 0.45, ease: SMOOTH_EASE }}
              className="pointer-events-none absolute inset-0 z-20 rounded-2xl border-2 border-[#D946EF]"
              style={{
                boxShadow: "inset 0 0 28px rgba(217, 70, 239, 0.35)",
              }}
            />
          )}
        </AnimatePresence>

        {/* Floating Frosted-Glass Pill Dock Toolbar (Figma / Apple Studio Style) */}
        <div className="pointer-events-none absolute inset-x-3 top-3 z-20 flex justify-center">
          <div
            ref={toolbarRef}
            role="toolbar"
            aria-label="Whiteboard drawing tools"
            aria-controls="feynman-whiteboard-canvas"
            {...({ focusgroup: "toolbar wrap" } as Record<string, string>)}
            className="ascent-glass-strong pointer-events-auto flex max-w-full flex-wrap items-center justify-center gap-1.5 rounded-2xl px-2.5 py-1.5 shadow-[0_12px_40px_rgba(0,0,0,0.55)]"
          >
            {/* Pen & Eraser with sliding layoutId indicator */}
            <div
              role="group"
              aria-label="Drawing tool"
              className="flex items-center gap-1"
            >
              {(
                [
                  { id: "pen" as ToolMode, label: "Pen", aria: "Pen tool", Icon: Pen },
                  {
                    id: "eraser" as ToolMode,
                    label: "Eraser",
                    aria: "Eraser tool",
                    Icon: Eraser,
                  },
                ] as const
              ).map((item) => {
                const active = tool === item.id;
                const Icon = item.Icon;
                return (
                  <motion.button
                    key={item.id}
                    type="button"
                    whileTap={{ scale: 0.94 }}
                    transition={SNAPPY_SPRING}
                    aria-label={item.aria}
                    aria-pressed={active}
                    title={item.label}
                    onClick={() => setTool(item.id)}
                    className={`relative inline-flex min-h-8 min-w-8 items-center justify-center gap-1.5 rounded-xl px-2.5 text-xs font-semibold transition-colors ${
                      active
                        ? "text-white"
                        : "text-[#C4B5FD] hover:bg-white/10 hover:text-white"
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="active-canvas-tool"
                        transition={SNAPPY_SPRING}
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 z-0 rounded-xl bg-gradient-to-r from-[#5F0099] to-[#7C3AED] shadow-[0_0_16px_rgba(124,58,237,0.45)]"
                      />
                    )}
                    <Icon className="relative z-10 h-3.5 w-3.5" aria-hidden="true" />
                    <span className="relative z-10 hidden sm:inline">
                      {item.label}
                    </span>
                  </motion.button>
                );
              })}
            </div>

            <span
              role="separator"
              aria-orientation="vertical"
              className="mx-0.5 hidden h-5 w-px bg-[#414361] sm:inline-block"
            />

            {/* 4 AscentLab High-Contrast Colors with Spring Scale */}
            <div
              role="group"
              aria-label="Stroke colors"
              className="flex items-center gap-1"
            >
              {STROKE_COLORS.map((swatch) => {
                const selected = tool === "pen" && color === swatch.hex;
                const displayHex =
                  swatch.id === "white"
                    ? canvasPalette.primaryInk
                    : swatch.id === "sky"
                      ? canvasPalette.skyInk
                      : swatch.hex;
                const displayLabel =
                  swatch.id === "white" && appearance !== "original"
                    ? "Deep Ink"
                    : swatch.label;
                return (
                  <motion.button
                    key={swatch.id}
                    type="button"
                    whileHover={{ scale: 1.12 }}
                    whileTap={{ scale: 0.9 }}
                    transition={SNAPPY_SPRING}
                    aria-label={`Color ${displayLabel}`}
                    aria-pressed={selected}
                    title={displayLabel}
                    onClick={() => {
                      setColor(swatch.hex);
                      setTool("pen");
                    }}
                    className={`inline-flex min-h-8 min-w-8 items-center justify-center rounded-xl transition-colors ${
                      selected
                        ? "bg-white/12 ring-2 ring-[#D946EF]"
                        : "hover:bg-white/10"
                    }`}
                  >
                    <motion.span
                      aria-hidden="true"
                      animate={{ scale: selected ? 1.14 : 1 }}
                      transition={SNAPPY_SPRING}
                      className="h-4 w-4 rounded-full border border-white/25 shadow-sm"
                      style={{ backgroundColor: displayHex }}
                    />
                  </motion.button>
                );
              })}
            </div>

            <span
              role="separator"
              aria-orientation="vertical"
              className="mx-0.5 hidden h-5 w-px bg-[#414361] sm:inline-block"
            />

            {/* Brush Sizes */}
            <div
              role="group"
              aria-label="Brush size"
              className="flex items-center gap-1"
            >
              {(Object.keys(BRUSH_SIZES) as BrushSizeKey[]).map((key) => {
                const cfg = BRUSH_SIZES[key];
                const selected = brushSize === key;
                return (
                  <motion.button
                    key={key}
                    type="button"
                    whileTap={{ scale: 0.92 }}
                    transition={SNAPPY_SPRING}
                    aria-label={`${cfg.label} brush size`}
                    aria-pressed={selected}
                    title={`${cfg.label} stroke`}
                    onClick={() => setBrushSize(key)}
                    className={`inline-flex min-h-8 min-w-8 items-center justify-center rounded-xl transition-colors ${
                      selected
                        ? "bg-[#7C3AED]/30 text-white ring-1 ring-[#D946EF]"
                        : "text-[#9CA3AF] hover:bg-white/10 hover:text-white"
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className="rounded-full bg-current"
                      style={{ width: cfg.dotPx, height: cfg.dotPx }}
                    />
                  </motion.button>
                );
              })}
            </div>

            <span
              role="separator"
              aria-orientation="vertical"
              className="mx-0.5 hidden h-5 w-px bg-[#414361] sm:inline-block"
            />

            {/* Undo, Redo, Dot Grid, Clear with tactile tap feedback */}
            <div
              role="group"
              aria-label="Canvas actions"
              className="flex items-center gap-1"
            >
              <motion.button
                type="button"
                whileTap={canUndo ? { scale: 0.92 } : undefined}
                transition={SNAPPY_SPRING}
                aria-label="Undo last stroke"
                aria-disabled={!canUndo}
                title="Undo (Ctrl+Z)"
                onClick={() => {
                  if (canUndo) handleUndo();
                }}
                className={`inline-flex min-h-8 min-w-8 items-center justify-center rounded-xl transition-colors ${
                  canUndo
                    ? "text-[#E9D5FF] hover:bg-white/10 hover:text-white"
                    : "cursor-not-allowed text-[#414361]"
                }`}
              >
                <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
              </motion.button>
              <motion.button
                type="button"
                whileTap={canRedo ? { scale: 0.92 } : undefined}
                transition={SNAPPY_SPRING}
                aria-label="Redo stroke"
                aria-disabled={!canRedo}
                title="Redo (Ctrl+Y)"
                onClick={() => {
                  if (canRedo) handleRedo();
                }}
                className={`inline-flex min-h-8 min-w-8 items-center justify-center rounded-xl transition-colors ${
                  canRedo
                    ? "text-[#E9D5FF] hover:bg-white/10 hover:text-white"
                    : "cursor-not-allowed text-[#414361]"
                }`}
              >
                <Redo2 className="h-3.5 w-3.5" aria-hidden="true" />
              </motion.button>
              <motion.button
                type="button"
                whileTap={{ scale: 0.92 }}
                transition={SNAPPY_SPRING}
                aria-label="Toggle dot grid"
                aria-pressed={showDotGrid}
                title="Toggle dot grid"
                onClick={handleToggleGrid}
                className={`inline-flex min-h-8 min-w-8 items-center justify-center rounded-xl transition-colors ${
                  showDotGrid
                    ? "bg-[#7C3AED]/25 text-[#D946EF]"
                    : "text-[#9CA3AF] hover:bg-white/10 hover:text-white"
                }`}
              >
                <Grid3X3 className="h-3.5 w-3.5" aria-hidden="true" />
              </motion.button>
              <motion.button
                type="button"
                whileTap={canClear ? { scale: 0.92 } : undefined}
                transition={SNAPPY_SPRING}
                aria-label="Clear whiteboard"
                aria-disabled={!canClear}
                title="Clear canvas"
                onClick={() => {
                  if (canClear) handleClear();
                }}
                className={`inline-flex min-h-8 min-w-8 items-center justify-center rounded-xl transition-colors ${
                  canClear
                    ? "text-rose-300 hover:bg-rose-500/15 hover:text-rose-200"
                    : "cursor-not-allowed text-[#414361]"
                }`}
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              </motion.button>
            </div>

            <span
              role="separator"
              aria-orientation="vertical"
              className="mx-0.5 hidden h-5 w-px bg-[#414361] sm:inline-block"
            />

            {/* Pro Vision Tools: Photo/Diagram Upload & PDF Export */}
            <div
              role="group"
              aria-label="AscentLab Pro whiteboard tools"
              className="flex items-center gap-1"
            >
              <button
                type="button"
                title={
                  canUploadPhoto
                    ? "Upload handwritten notes or textbook diagram photo"
                    : "Upload Photo / Diagram (AscentLab Pro)"
                }
                onClick={() => {
                  if (!canUploadPhoto) {
                    onLockedPhotoUpload?.();
                    return;
                  }
                  fileInputRef.current?.click();
                }}
                className={`inline-flex min-h-8 items-center gap-1.5 rounded-xl px-2.5 text-xs font-medium transition-colors ${
                  uploadedBgUrl
                    ? "bg-[#7C3AED]/30 text-[#F5D0FE] ring-1 ring-[#D946EF]/60"
                    : "text-[#E9D5FF] hover:bg-white/10 hover:text-white"
                }`}
              >
                <ImagePlus className="h-3.5 w-3.5 text-[#D946EF]" aria-hidden="true" />
                <span className="hidden md:inline">Photo</span>
                {!canUploadPhoto && <ProBadge locked />}
              </button>

              {uploadedBgUrl && (
                <>
                  <button
                    type="button"
                    aria-pressed={dimUploadedPhoto}
                    title={
                      dimUploadedPhoto
                        ? "Brighten uploaded photo"
                        : "Dim photo so bright ink stands out"
                    }
                    aria-label="Toggle uploaded photo brightness"
                    onClick={() => setDimUploadedPhoto((d) => !d)}
                    className={`inline-flex min-h-8 min-w-8 items-center justify-center rounded-xl transition-colors ${
                      dimUploadedPhoto
                        ? "bg-[#7C3AED]/30 text-[#D946EF]"
                        : "text-[#C4B5FD] hover:bg-white/10 hover:text-white"
                    }`}
                  >
                    <Contrast className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    title="Remove uploaded photo"
                    aria-label="Remove uploaded photo"
                    onClick={handleRemovePhoto}
                    className="inline-flex min-h-8 min-w-8 items-center justify-center rounded-xl text-rose-300 transition-colors hover:bg-rose-500/15 hover:text-rose-200"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </>
              )}

              {onExportPdf && (
                <button
                  type="button"
                  title={
                    canExportPdf
                      ? "Export Whiteboard & Notes as PDF"
                      : "Export Whiteboard & Notes as PDF (AscentLab Pro)"
                  }
                  onClick={onExportPdf}
                  className="inline-flex min-h-8 items-center gap-1.5 rounded-xl px-2.5 text-xs font-medium text-[#E9D5FF] transition-colors hover:bg-white/10 hover:text-white"
                >
                  <FileDown className="h-3.5 w-3.5 text-[#C4B5FD]" aria-hidden="true" />
                  <span className="hidden md:inline">PDF</span>
                  {!canExportPdf && <ProBadge locked />}
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Subtle Empty-State Cue */}
        {!hasVisibleArt && (
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center p-6 pt-16 text-center">
            <div className="ascent-glass max-w-xs rounded-2xl px-5 py-4">
              <p className="text-sm font-semibold text-white">
                Sketch as you teach
              </p>
              <p className="mt-1 text-xs leading-relaxed text-[#9CA3AF]">
                Draw diagrams, arrows, or equations here. {STUDIO_CONFIG.appName}{" "}
                inspects your canvas alongside your voice to catch visual gaps.
              </p>
            </div>
          </div>
        )}

        {/* Bottom Overlay Pills: Topic Watermark (left) & Canvas Vision Status (right) */}
        <div className="pointer-events-none absolute inset-x-3 bottom-3 flex items-center justify-between gap-2">
          {topic ? (
            <div className="ascent-glass flex items-center gap-2 rounded-full px-3 py-1 text-xs text-[#C4B5FD]">
              <span className="h-2 w-2 rounded-full bg-[#D946EF] shadow-[0_0_10px_#D946EF]" />
              <span className="max-w-[240px] truncate font-semibold text-white">
                {topic}
              </span>
            </div>
          ) : (
            <span />
          )}

          <div className="flex items-center gap-2">
            <AnimatePresence>
              {showSyncedPill && (
                <motion.div
                  key="canvas-synced-badge"
                  role="status"
                  initial={{ opacity: 0, y: 6, scale: 0.94 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 4, scale: 0.94 }}
                  transition={{ duration: 0.22, ease: SMOOTH_EASE }}
                  className="inline-flex items-center gap-1 rounded-full border border-[#D946EF]/65 bg-[#1a1229]/95 px-2.5 py-1 text-[11px] font-semibold text-[#F5D0FE] shadow-[0_0_16px_rgba(217,70,239,0.28)] backdrop-blur-md"
                >
                  <Check className="h-3 w-3 text-[#D946EF]" aria-hidden="true" />
                  <span>Canvas synced</span>
                </motion.div>
              )}
            </AnimatePresence>

            <div className="ascent-glass flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-medium">
              <Eye
                className={`h-3.5 w-3.5 ${
                  hasVisibleArt ? "text-[#D946EF]" : "text-[#9CA3AF]"
                }`}
                aria-hidden="true"
              />
              <span className={hasVisibleArt ? "text-[#F5D0FE]" : "text-[#9CA3AF]"}>
                {uploadedBgUrl
                  ? historyMeta.strokeCount > 0
                    ? `Photo + ${historyMeta.strokeCount} strokes`
                    : "Photo active"
                  : hasVisibleArt
                    ? `Sketch active (${historyMeta.strokeCount})`
                    : "Canvas blank"}
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
});
