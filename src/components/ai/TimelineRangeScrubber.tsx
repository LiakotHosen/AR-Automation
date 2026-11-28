"use client";

import { useEffect, useRef, useState } from "react";
import { formatDuration, parseTimecode } from "@/lib/clipperHelpers";
import { Plus, Scissors, Check, Clock } from "lucide-react";

interface TimelineRangeScrubberProps {
  duration: number;
  playTime: number;
  rangeStart: number;
  rangeEnd: number;
  hasActiveClip: boolean;
  disabled?: boolean;
  onSeek: (timeSec: number) => void;
  onRangeChange: (startSec: number, endSec: number) => void;
  onUpdateActiveClip: (startSec: number, endSec: number) => void;
  onAddClipFromRange: (startSec: number, endSec: number) => void;
}

type DragMode = "start" | "end" | "move" | "seek" | null;

export function TimelineRangeScrubber({
  duration,
  playTime,
  rangeStart,
  rangeEnd,
  hasActiveClip,
  disabled = false,
  onSeek,
  onRangeChange,
  onUpdateActiveClip,
  onAddClipFromRange,
}: TimelineRangeScrubberProps) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{
    mode: DragMode;
    originX: number;
    originStart: number;
    originEnd: number;
  }>({ mode: null, originX: 0, originStart: 0, originEnd: 0 });

  const [editingField, setEditingField] = useState<"start" | "end" | null>(null);
  const [draftValue, setDraftValue] = useState("");

  const safeDur = Math.max(1, duration);
  const clampedStart = Math.max(0, Math.min(rangeStart, safeDur - 0.5));
  const clampedEnd = Math.max(clampedStart + 0.5, Math.min(rangeEnd, safeDur));

  const startDisplay =
    editingField === "start" ? draftValue : formatDuration(clampedStart);
  const endDisplay =
    editingField === "end" ? draftValue : formatDuration(clampedEnd);

  const startPct = (clampedStart / safeDur) * 100;
  const endPct = (clampedEnd / safeDur) * 100;
  const playPct = Math.max(0, Math.min(100, (playTime / safeDur) * 100));

  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      const mode = dragRef.current.mode;
      const track = trackRef.current;
      if (!mode || !track) return;

      const rect = track.getBoundingClientRect();
      const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      const pointerSec = ratio * safeDur;

      if (mode === "seek") {
        onSeek(pointerSec);
        return;
      }

      if (mode === "start") {
        const nextStart = Math.max(
          0,
          Math.min(pointerSec, dragRef.current.originEnd - 1)
        );
        onRangeChange(
          Math.round(nextStart * 10) / 10,
          dragRef.current.originEnd
        );
        onSeek(nextStart);
        return;
      }

      if (mode === "end") {
        const nextEnd = Math.min(
          safeDur,
          Math.max(pointerSec, dragRef.current.originStart + 1)
        );
        onRangeChange(
          dragRef.current.originStart,
          Math.round(nextEnd * 10) / 10
        );
        onSeek(nextEnd);
        return;
      }

      if (mode === "move") {
        const deltaRatio = (e.clientX - dragRef.current.originX) / rect.width;
        const deltaSec = deltaRatio * safeDur;
        const span = dragRef.current.originEnd - dragRef.current.originStart;
        const nextStart = Math.max(
          0,
          Math.min(safeDur - span, dragRef.current.originStart + deltaSec)
        );
        onRangeChange(
          Math.round(nextStart * 10) / 10,
          Math.round((nextStart + span) * 10) / 10
        );
      }
    };

    const onPointerUp = () => {
      dragRef.current.mode = null;
    };

    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
    };
  }, [safeDur, onRangeChange, onSeek]);

  const beginDrag = (e: React.PointerEvent, mode: DragMode) => {
    if (disabled) return;
    e.stopPropagation();
    dragRef.current = {
      mode,
      originX: e.clientX,
      originStart: clampedStart,
      originEnd: clampedEnd,
    };
    if (mode === "seek" && trackRef.current) {
      const rect = trackRef.current.getBoundingClientRect();
      const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      onSeek(ratio * safeDur);
    }
  };

  const commitStartText = () => {
    const parsed = parseTimecode(draftValue);
    setEditingField(null);
    if (parsed === null) return;
    const nextStart = Math.max(0, Math.min(parsed, clampedEnd - 1));
    onRangeChange(nextStart, clampedEnd);
    onSeek(nextStart);
  };

  const commitEndText = () => {
    const parsed = parseTimecode(draftValue);
    setEditingField(null);
    if (parsed === null) return;
    const nextEnd = Math.min(safeDur, Math.max(parsed, clampedStart + 1));
    onRangeChange(clampedStart, nextEnd);
    onSeek(nextEnd);
  };

  return (
    <div className="mt-4 w-full rounded-xl bg-black/40 border border-white/10 p-3.5 space-y-3 select-none">
      {/* Top Info */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <div className="flex items-center gap-2 font-semibold text-white">
          <Scissors className="w-3.5 h-3.5 text-rose-500" />
          <span>Interactive Timeline Trim (Drag Handles or Click to Scrub)</span>
        </div>
        <div className="flex items-center gap-3 text-neutral-400 font-mono">
          <span>
            Selection:{" "}
            <strong className="text-rose-400">
              {formatDuration(clampedStart)} – {formatDuration(clampedEnd)}
            </strong>{" "}
            ({formatDuration(clampedEnd - clampedStart)})
          </span>
          <span>Total: {formatDuration(safeDur)}</span>
        </div>
      </div>

      {/* Draggable Timeline Track */}
      <div
        ref={trackRef}
        onPointerDown={(e) => beginDrag(e, "seek")}
        className="relative h-11 w-full rounded-lg bg-[#0d070a] border border-white/10 cursor-pointer overflow-hidden"
      >
        {/* Subtle tick marks */}
        <div className="absolute inset-0 flex justify-between px-2 pointer-events-none opacity-20">
          {Array.from({ length: 13 }).map((_, idx) => (
            <div key={idx} className="w-px h-full bg-white/30" />
          ))}
        </div>

        {/* Selected Range Window */}
        <div
          onPointerDown={(e) => beginDrag(e, "move")}
          style={{
            left: `${startPct}%`,
            width: `${Math.max(1, endPct - startPct)}%`,
          }}
          className="absolute top-0 bottom-0 bg-rose-500/25 border-y-2 border-rose-500 cursor-grab active:cursor-grabbing"
        >
          {/* Left Trim Handle */}
          <div
            onPointerDown={(e) => beginDrag(e, "start")}
            title="Drag Start Handle"
            className="absolute left-0 top-0 bottom-0 w-3 -ml-1.5 bg-rose-500 hover:bg-rose-400 cursor-ew-resize flex items-center justify-center rounded-l"
          >
            <span className="w-0.5 h-4 bg-white/90 rounded-full" />
          </div>

          {/* Right Trim Handle */}
          <div
            onPointerDown={(e) => beginDrag(e, "end")}
            title="Drag End Handle"
            className="absolute right-0 top-0 bottom-0 w-3 -mr-1.5 bg-rose-500 hover:bg-rose-400 cursor-ew-resize flex items-center justify-center rounded-r"
          >
            <span className="w-0.5 h-4 bg-white/90 rounded-full" />
          </div>
        </div>

        {/* Live Playhead Needle */}
        <div
          style={{ left: `${playPct}%` }}
          className="absolute top-0 bottom-0 w-0.5 bg-amber-400 pointer-events-none shadow-[0_0_8px_rgba(251,191,36,0.9)]"
        >
          <div className="w-2.5 h-2.5 -ml-1 rounded-full bg-amber-400" />
        </div>
      </div>

      {/* Exact MM:SS Inputs & Playhead Mark Actions */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 pt-0.5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5">
            <span className="text-[11px] text-neutral-400">Start</span>
            <input
              type="text"
              value={startDisplay}
              onFocus={() => {
                setEditingField("start");
                setDraftValue(formatDuration(clampedStart));
              }}
              onChange={(e) => setDraftValue(e.target.value)}
              onBlur={commitStartText}
              onKeyDown={(e) => {
                if (e.key === "Enter") commitStartText();
              }}
              className="w-16 px-2 py-1 rounded-md bg-black/50 border border-white/15 text-xs font-mono text-white text-center focus:outline-none focus:border-rose-500"
            />
            <button
              type="button"
              disabled={disabled}
              onClick={() => {
                const nextStart = Math.max(0, Math.min(playTime, clampedEnd - 1));
                onRangeChange(Math.round(nextStart * 10) / 10, clampedEnd);
              }}
              title="Set Start to current Playhead time"
              className="px-2 py-1 rounded-md bg-white/[0.06] hover:bg-white/[0.12] text-[10px] font-medium text-neutral-200 flex items-center gap-1"
            >
              <Clock className="w-3 h-3 text-amber-400" />
              Mark In
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-[11px] text-neutral-400">End</span>
            <input
              type="text"
              value={endDisplay}
              onFocus={() => {
                setEditingField("end");
                setDraftValue(formatDuration(clampedEnd));
              }}
              onChange={(e) => setDraftValue(e.target.value)}
              onBlur={commitEndText}
              onKeyDown={(e) => {
                if (e.key === "Enter") commitEndText();
              }}
              className="w-16 px-2 py-1 rounded-md bg-black/50 border border-white/15 text-xs font-mono text-white text-center focus:outline-none focus:border-rose-500"
            />
            <button
              type="button"
              disabled={disabled}
              onClick={() => {
                const nextEnd = Math.min(safeDur, Math.max(playTime, clampedStart + 1));
                onRangeChange(clampedStart, Math.round(nextEnd * 10) / 10);
              }}
              title="Set End to current Playhead time"
              className="px-2 py-1 rounded-md bg-white/[0.06] hover:bg-white/[0.12] text-[10px] font-medium text-neutral-200 flex items-center gap-1"
            >
              <Clock className="w-3 h-3 text-amber-400" />
              Mark Out
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {hasActiveClip && (
            <button
              type="button"
              disabled={disabled}
              onClick={() => onUpdateActiveClip(clampedStart, clampedEnd)}
              className="px-2.5 py-1.5 rounded-lg bg-white/[0.08] hover:bg-white/[0.14] border border-white/10 text-[11px] font-semibold text-white flex items-center gap-1"
            >
              <Check className="w-3.5 h-3.5 text-emerald-400" />
              Apply to Selected
            </button>
          )}
          <button
            type="button"
            disabled={disabled}
            onClick={() => onAddClipFromRange(clampedStart, clampedEnd)}
            className="px-3 py-1.5 rounded-lg bg-rose-500 hover:bg-rose-600 text-[11px] font-semibold text-white flex items-center gap-1 shadow-glow-sm"
          >
            <Plus className="w-3.5 h-3.5" />
            Add as Clip
          </button>
        </div>
      </div>
    </div>
  );
}
