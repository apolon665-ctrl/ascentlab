"use client";

import { useState } from "react";
import {
  Check,
  Gem,
  Loader2,
  Palette,
  Sparkles,
  Trash2,
  Type,
} from "lucide-react";
import {
  CUSTOM_COLOR_SWATCHES,
  QUICK_TITLE_TEMPLATES,
  TITLE_FONTS,
  TITLE_ICONS,
  TITLE_PRESETS,
  TITLE_PRESET_MAP,
  type CustomTitle,
  type CustomTitleFontId,
  type CustomTitleIconId,
  type CustomTitlePresetId,
} from "@/lib/titles";
import type { UserProfile } from "@/lib/types";
import { CustomTitleBadge } from "@/components/CustomTitleBadge";
import { UserAvatar } from "@/components/UserAvatar";

interface CustomTitleEditorProps {
  student: UserProfile;
  currentTitle: CustomTitle | null;
  canEdit: boolean;
  isSaving: boolean;
  onSave: (nextTitle: CustomTitle) => Promise<void>;
  onRemove: () => Promise<void>;
}

export function CustomTitleEditor({
  student,
  currentTitle,
  canEdit,
  isSaving,
  onSave,
  onRemove,
}: CustomTitleEditorProps) {
  const [label, setLabel] = useState<string>(currentTitle?.label ?? "");
  const [preset, setPreset] = useState<CustomTitlePresetId>(
    currentTitle?.preset ?? "ruby",
  );
  const [color, setColor] = useState<string>(
    currentTitle?.color ?? TITLE_PRESET_MAP.ruby.defaultColor,
  );
  const [secondaryColor, setSecondaryColor] = useState<string>(
    currentTitle?.secondaryColor ?? TITLE_PRESET_MAP.ruby.defaultSecondary,
  );
  const [font, setFont] = useState<CustomTitleFontId>(
    currentTitle?.font ?? "serif",
  );
  const [icon, setIcon] = useState<CustomTitleIconId>(
    currentTitle?.icon ?? "gem",
  );
  const [shining, setShining] = useState<boolean>(
    currentTitle?.shining ?? true,
  );

  const previewTitle: CustomTitle = {
    label: label.trim() || "Ruby Legend",
    preset,
    color,
    secondaryColor,
    font,
    icon,
    shining,
  };

  const handleSelectPreset = (nextPreset: CustomTitlePresetId) => {
    setPreset(nextPreset);
    const meta = TITLE_PRESET_MAP[nextPreset];
    if (nextPreset !== "custom") {
      setColor(meta.defaultColor);
      setSecondaryColor(meta.defaultSecondary);
      if (icon === "none") {
        setIcon(meta.defaultIcon);
      }
    }
  };

  const handleApplyTemplate = (
    tpl: (typeof QUICK_TITLE_TEMPLATES)[number],
  ) => {
    const meta = TITLE_PRESET_MAP[tpl.preset];
    setLabel(tpl.label);
    setPreset(tpl.preset);
    setColor(meta.defaultColor);
    setSecondaryColor(meta.defaultSecondary);
    setFont(tpl.font);
    setIcon(tpl.icon);
    setShining(tpl.shining);
  };

  const handleSaveClick = async () => {
    const trimmed = label.replace(/\s+/g, " ").trim().slice(0, 28);
    if (!trimmed) return;
    await onSave({
      label: trimmed,
      preset,
      color,
      secondaryColor,
      font,
      icon,
      shining,
    });
  };

  return (
    <section className="rounded-2xl border border-white/[0.08] bg-[#130D20] p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Gem className="h-3.5 w-3.5 text-rose-400" aria-hidden="true" />
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[#F8FAFC]">
            Custom Student Title Studio
          </h3>
        </div>
        <span className="rounded-md border border-white/[0.08] bg-[#1a1229] px-2 py-0.5 text-[10px] font-medium text-[#C4B5FD]">
          Leaderboard · Sidebar · Profile
        </span>
      </div>

      {/* Live Shining Preview Stage */}
      <div className="mb-4 rounded-xl border border-white/[0.08] bg-[#0D0916] p-3.5">
        <div className="mb-2 flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-[#94A3B8]">
          <span>Live Preview</span>
          <span>
            {currentTitle ? "Currently Assigned" : "No Title Assigned Yet"}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <UserAvatar
            name={student.displayName}
            email={student.email}
            photoURL={student.photoURL}
            size={44}
          />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="truncate text-sm font-bold text-[#F8FAFC]">
                {student.displayName}
              </span>
              <CustomTitleBadge title={previewTitle} size="md" />
            </div>
            <p className="mt-1 text-[11px] text-[#94A3B8]">
              {label.trim()
                ? "Updates instantly across the Summit Leaderboard and student profile."
                : "Type any custom title below or click a Ruby / Diamond preset!"}
            </p>
          </div>
        </div>
      </div>

      {!canEdit ? (
        <p className="rounded-xl border border-white/[0.08] bg-[#1a1229] px-3 py-2.5 text-xs text-[#94A3B8]">
          Admins can grant or edit custom titles on Student accounts. Only the
          platform Owner can assign custom titles to Owner or Admin accounts.
        </p>
      ) : (
        <div className="space-y-4">
          {/* 1-Click Luxury Gem Templates */}
          <div>
            <p className="mb-1.5 text-[11px] font-semibold text-[#94A3B8]">
              Quick Luxury Presets (1-Click)
            </p>
            <div className="flex flex-wrap gap-1.5">
              {QUICK_TITLE_TEMPLATES.map((tpl) => {
                const meta = TITLE_PRESET_MAP[tpl.preset];
                return (
                  <button
                    key={tpl.label}
                    type="button"
                    disabled={isSaving}
                    onClick={() => handleApplyTemplate(tpl)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.1] bg-[#1a1229] px-2.5 py-1 text-[11px] font-medium text-[#CBD5E1] transition-colors hover:border-purple-400/40 hover:text-white disabled:opacity-50"
                  >
                    <span
                      aria-hidden="true"
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundImage: meta.gradient }}
                    />
                    <span>{tpl.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Free-form Title Text */}
          <div>
            <div className="mb-1 flex items-center justify-between">
              <label
                htmlFor={`custom-title-input-${student.uid}`}
                className="text-[11px] font-semibold text-[#CBD5E1]"
              >
                Title Text (Any Custom Title)
              </label>
              <span className="font-mono text-[10px] text-[#94A3B8]">
                {label.length}/28
              </span>
            </div>
            <input
              id={`custom-title-input-${student.uid}`}
              type="text"
              maxLength={28}
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="e.g. Ruby Legend, Math Wizard, Diamond Mind..."
              className="min-h-10 w-full rounded-xl border border-white/[0.1] bg-[#1a1229] px-3 py-2 text-sm text-[#F8FAFC] placeholder:text-[#64748B] focus:border-[#7C3AED] focus:outline-none"
            />
          </div>

          {/* Gem & Metallic Style Picker */}
          <div>
            <p className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold text-[#CBD5E1]">
              <Palette className="h-3.5 w-3.5 text-[#C4B5FD]" aria-hidden="true" />
              <span>Color &amp; Gemstone Style</span>
            </p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {TITLE_PRESETS.map((item) => {
                const selected = preset === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    disabled={isSaving}
                    onClick={() => handleSelectPreset(item.id)}
                    className={`flex items-center gap-2 rounded-xl border px-2.5 py-2 text-left transition-all ${
                      selected
                        ? "border-[#D946EF] bg-[#1E1633] text-white"
                        : "border-white/[0.08] bg-[#1a1229] text-[#CBD5E1] hover:border-purple-400/35"
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className="h-4 w-4 shrink-0 rounded-full border border-white/40"
                      style={{
                        backgroundImage:
                          item.id === "custom"
                            ? `linear-gradient(135deg, ${color}, ${secondaryColor})`
                            : item.gradient,
                      }}
                    />
                    <span className="truncate text-[11px] font-semibold">
                      {item.name}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Full Custom Color Picker Controls (shown when Custom Color selected, or click any swatch to switch) */}
            <div className="mt-2.5 rounded-xl border border-white/[0.08] bg-[#1a1229] p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-semibold text-[#CBD5E1]">
                  Custom Gradient Colors
                </span>
                <div className="flex items-center gap-3">
                  <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] text-[#94A3B8]">
                    <span>Primary</span>
                    <input
                      type="color"
                      value={color}
                      onChange={(e) => {
                        setPreset("custom");
                        setColor(e.target.value.toUpperCase());
                      }}
                      className="h-6 w-8 cursor-pointer rounded border border-white/20 bg-transparent p-0"
                    />
                  </label>
                  <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] text-[#94A3B8]">
                    <span>Accent</span>
                    <input
                      type="color"
                      value={secondaryColor}
                      onChange={(e) => {
                        setPreset("custom");
                        setSecondaryColor(e.target.value.toUpperCase());
                      }}
                      className="h-6 w-8 cursor-pointer rounded border border-white/20 bg-transparent p-0"
                    />
                  </label>
                </div>
              </div>

              <div className="mt-2 flex flex-wrap gap-1.5">
                {CUSTOM_COLOR_SWATCHES.map((sw) => (
                  <button
                    key={sw.name}
                    type="button"
                    title={sw.name}
                    onClick={() => {
                      setPreset("custom");
                      setColor(sw.primary);
                      setSecondaryColor(sw.secondary);
                    }}
                    className="h-5 w-7 rounded-md border border-white/25 transition-transform hover:scale-110"
                    style={{
                      backgroundImage: `linear-gradient(120deg, ${sw.primary}, ${sw.secondary})`,
                    }}
                    aria-label={`Apply ${sw.name} color gradient`}
                  />
                ))}
              </div>
            </div>
          </div>

          {/* Font Style Picker (Шрифт) */}
          <div>
            <p className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold text-[#CBD5E1]">
              <Type className="h-3.5 w-3.5 text-[#C4B5FD]" aria-hidden="true" />
              <span>Font Style (Шрифт)</span>
            </p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {TITLE_FONTS.map((f) => {
                const selected = font === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    disabled={isSaving}
                    onClick={() => setFont(f.id)}
                    className={`flex flex-col items-start rounded-xl border px-3 py-2 text-left transition-all ${
                      selected
                        ? "border-[#D946EF] bg-[#1E1633] text-white"
                        : "border-white/[0.08] bg-[#1a1229] text-[#CBD5E1] hover:border-purple-400/35"
                    }`}
                  >
                    <span className={`text-xs text-[#F8FAFC] ${f.className}`}>
                      {f.sample}
                    </span>
                    <span className="mt-0.5 text-[10px] text-[#94A3B8]">
                      {f.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Badge Icon + Shining Toggle */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_auto]">
            <div>
              <p className="mb-1.5 text-[11px] font-semibold text-[#CBD5E1]">
                Title Emblem Icon
              </p>
              <div className="flex flex-wrap gap-1.5">
                {TITLE_ICONS.map((ic) => {
                  const selected = icon === ic.id;
                  return (
                    <button
                      key={ic.id}
                      type="button"
                      disabled={isSaving}
                      onClick={() => setIcon(ic.id)}
                      className={`rounded-lg border px-2 py-1 text-[11px] font-medium transition-colors ${
                        selected
                          ? "border-[#D946EF] bg-[#1E1633] text-white"
                          : "border-white/[0.08] bg-[#1a1229] text-[#94A3B8] hover:text-white"
                      }`}
                    >
                      {ic.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-col justify-end">
              <button
                type="button"
                role="switch"
                aria-checked={shining}
                disabled={isSaving}
                onClick={() => setShining((prev) => !prev)}
                className={`inline-flex min-h-10 items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition-all ${
                  shining
                    ? "border-amber-400/45 bg-amber-400/15 text-amber-200"
                    : "border-white/[0.08] bg-[#1a1229] text-[#94A3B8]"
                }`}
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{shining ? "Shining ON" : "Shining OFF"}</span>
              </button>
            </div>
          </div>

          {/* Save / Remove Actions */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.08] pt-3">
            <button
              type="button"
              disabled={isSaving || label.trim().length === 0}
              onClick={() => void handleSaveClick()}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#D946EF] px-4 py-2 text-xs font-semibold text-white transition-all hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-45"
            >
              {isSaving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>
                {currentTitle ? "Update Custom Title" : "Grant Custom Title"}
              </span>
            </button>

            {currentTitle && (
              <button
                type="button"
                disabled={isSaving}
                onClick={() => void onRemove()}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-rose-500/35 bg-rose-500/12 px-3 py-1.5 text-xs font-semibold text-rose-200 transition-colors hover:bg-rose-500/20 disabled:opacity-45"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Remove Title</span>
              </button>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
