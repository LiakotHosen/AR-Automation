"use client";

import { useEffect, useRef, useState } from "react";
import {
  audioDuration,
  clipDuration,
  EditorAudioTrack,
  EditorClip,
  EditorProjectState,
  EditorStickerLayer,
  EditorTextLayer,
  formatTimecodeMs,
  SelectedEditorItem,
} from "@/lib/editorTypes";
import {
  ArrowLeft,
  ArrowRight,
  Copy,
  Film,
  Grid,
  Maximize2,
  Music,
  Repeat,
  Scissors,
  Trash2,
  Type,
  ZoomIn,
  ZoomOut,
} from "lucide-react";

interface EditorTimelineProps {
  project: EditorProjectState;
  currentTime: number;
  totalDuration: number;
  selected: SelectedEditorItem;
  snapEnabled: boolean;
  loopEnabled: boolean;
  onToggleSnap: () => void;
  onToggleLoop: () => void;
  onSeek: (timeSec: number) => void;
  onSelect: (item: SelectedEditorItem) => void;
  onSplitAtPlayhead: () => void;
  onDeleteSelected: () => void;
  onDuplicateSelected: () => void;
  onNudgeSelected: (deltaSec: number) => void;
  onUpdateClip: (id: string, patch: Partial<EditorClip>) => void;
  onUpdateAudio: (id: string, patch: Partial<EditorAudioTrack>) => void;
  onUpdateText: (id: string, patch: Partial<EditorTextLayer>) => void;
  onUpdateSticker: (id: string, patch: Partial<EditorStickerLayer>) => void;
}

type DragAction =
  | { kind: "scrub" }
  | {
      kind: "move-clip" | "trim-clip-start" | "trim-clip-end";
      id: string;
      startX: number;
      origOffset: number;
      origTrimStart: number;
      origTrimEnd: number;
      speed: number;
      sourceDuration: number;
    }
  | {
      kind: "move-audio" | "trim-audio-start" | "trim-audio-end";
      id: string;
      startX: number;
      origOffset: number;
      origTrimStart: number;
      origTrimEnd: number;
      sourceDuration: number;
    }
  | {
      kind: "move-text" | "resize-text-end";
      id: string;
      startX: number;
      origOffset: number;
      origDuration: number;
    }
  | {
      kind: "move-sticker" | "resize-sticker-end";
      id: string;
      startX: number;
      origOffset: number;
      origDuration: number;
    }
  | null;

export function EditorTimeline({
  project,
  currentTime,
  totalDuration,
  selected,
  snapEnabled,
  loopEnabled,
  onToggleSnap,
  onToggleLoop,
  onSeek,
  onSelect,
  onSplitAtPlayhead,
  onDeleteSelected,
  onDuplicateSelected,
  onNudgeSelected,
  onUpdateClip,
  onUpdateAudio,
  onUpdateText,
  onUpdateSticker,
}: EditorTimelineProps) {
  const [pxPerSec, setPxPerSec] = useState(36);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<DragAction>(null);

  const timelineSpan = Math.max(25.8, totalDuration + 5);
  const trackWidthPx = Math.max(820, Math.round(timelineSpan * pxPerSec));

  const snapOffset = (candidate: number, selfId: string): number => {
    if (!snapEnabled) return Math.max(0, candidate);
    const threshold = 0.25;
    const snapPoints = [0, currentTime];
    for (const c of project.clips) {
      if (c.id === selfId) continue;
      snapPoints.push(c.offset, c.offset + clipDuration(c));
    }
    for (const a of project.audios) {
      if (a.id === selfId) continue;
      snapPoints.push(a.offset, a.offset + audioDuration(a));
    }
    for (const pt of snapPoints) {
      if (Math.abs(candidate - pt) <= threshold) return Math.max(0, pt);
    }
    return Math.max(0, Math.round(candidate * 10) / 10);
  };

  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      const d = dragRef.current;
      if (!d) return;

      if (d.kind === "scrub") {
        const container = scrollRef.current;
        if (!container) return;
        const rect = container.getBoundingClientRect();
        const x = e.clientX - rect.left + container.scrollLeft;
        onSeek(Math.max(0, Math.min(timelineSpan, x / pxPerSec)));
        return;
      }

      const deltaSec = (e.clientX - d.startX) / pxPerSec;

      if (d.kind === "move-clip") {
        onUpdateClip(d.id, { offset: snapOffset(d.origOffset + deltaSec, d.id) });
      } else if (d.kind === "trim-clip-start") {
        const maxTrim = d.origTrimEnd - 0.3;
        const nextTrimStart = Math.max(0, Math.min(maxTrim, d.origTrimStart + deltaSec * d.speed));
        const shift = (nextTrimStart - d.origTrimStart) / d.speed;
        onUpdateClip(d.id, {
          trimStart: Math.round(nextTrimStart * 10) / 10,
          offset: Math.max(0, Math.round((d.origOffset + shift) * 10) / 10),
        });
      } else if (d.kind === "trim-clip-end") {
        const minTrim = d.origTrimStart + 0.3;
        const nextTrimEnd = Math.min(
          d.sourceDuration,
          Math.max(minTrim, d.origTrimEnd + deltaSec * d.speed)
        );
        onUpdateClip(d.id, { trimEnd: Math.round(nextTrimEnd * 10) / 10 });
      } else if (d.kind === "move-audio") {
        onUpdateAudio(d.id, { offset: snapOffset(d.origOffset + deltaSec, d.id) });
      } else if (d.kind === "trim-audio-start") {
        const nextTrimStart = Math.max(0, Math.min(d.origTrimEnd - 0.3, d.origTrimStart + deltaSec));
        onUpdateAudio(d.id, {
          trimStart: Math.round(nextTrimStart * 10) / 10,
          offset: Math.max(0, Math.round((d.origOffset + (nextTrimStart - d.origTrimStart)) * 10) / 10),
        });
      } else if (d.kind === "trim-audio-end") {
        const nextTrimEnd = Math.min(d.sourceDuration, Math.max(d.origTrimStart + 0.3, d.origTrimEnd + deltaSec));
        onUpdateAudio(d.id, { trimEnd: Math.round(nextTrimEnd * 10) / 10 });
      } else if (d.kind === "move-text") {
        onUpdateText(d.id, { offset: snapOffset(d.origOffset + deltaSec, d.id) });
      } else if (d.kind === "resize-text-end") {
        onUpdateText(d.id, {
          duration: Math.max(0.5, Math.round((d.origDuration + deltaSec) * 10) / 10),
        });
      } else if (d.kind === "move-sticker") {
        onUpdateSticker(d.id, { offset: snapOffset(d.origOffset + deltaSec, d.id) });
      } else if (d.kind === "resize-sticker-end") {
        onUpdateSticker(d.id, {
          duration: Math.max(0.5, Math.round((d.origDuration + deltaSec) * 10) / 10),
        });
      }
    };

    const onPointerUp = () => {
      dragRef.current = null;
    };

    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
    };
  });

  const rulerStep = pxPerSec >= 55 ? 2 : 5;
  const ticks: number[] = [];
  for (let t = 0; t <= timelineSpan; t += rulerStep) {
    ticks.push(t);
  }

  return (
    <section className="h-56 shrink-0 bg-[#12090d] border-t border-white/10 flex flex-col select-none">
      {/* Timeline Toolbar */}
      <div className="h-10 px-3 border-b border-white/10 flex items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onSplitAtPlayhead}
            title="Split clip at playhead (S)"
            className="p-1.5 rounded-md text-neutral-300 hover:text-white hover:bg-white/[0.07] transition"
          >
            <Scissors className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            disabled={!selected}
            onClick={onDeleteSelected}
            title="Delete selected item (Del)"
            className="p-1.5 rounded-md text-neutral-300 hover:text-rose-400 hover:bg-white/[0.07] transition disabled:opacity-35"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            disabled={!selected}
            onClick={onDuplicateSelected}
            title="Duplicate selected item"
            className="p-1.5 rounded-md text-neutral-300 hover:text-white hover:bg-white/[0.07] transition disabled:opacity-35"
          >
            <Copy className="w-3.5 h-3.5" />
          </button>

          <span className="w-px h-4 bg-white/10 mx-1.5" />

          <button
            type="button"
            disabled={!selected}
            onClick={() => onNudgeSelected(-0.5)}
            title="Nudge left -0.5s"
            className="p-1.5 rounded-md text-neutral-300 hover:text-white hover:bg-white/[0.07] transition disabled:opacity-35"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            disabled={!selected}
            onClick={() => onNudgeSelected(0.5)}
            title="Nudge right +0.5s"
            className="p-1.5 rounded-md text-neutral-300 hover:text-white hover:bg-white/[0.07] transition disabled:opacity-35"
          >
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onToggleSnap}
            title="Toggle magnetic snap"
            className={`p-1.5 rounded-md transition ${
              snapEnabled
                ? "text-rose-400 bg-rose-500/15"
                : "text-neutral-400 hover:text-white hover:bg-white/[0.07]"
            }`}
          >
            <Grid className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onToggleLoop}
            title="Toggle loop playback"
            className={`p-1.5 rounded-md transition ${
              loopEnabled
                ? "text-rose-400 bg-rose-500/15"
                : "text-neutral-400 hover:text-white hover:bg-white/[0.07]"
            }`}
          >
            <Repeat className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="flex items-center gap-2.5 text-[11px] text-neutral-400">
          <span className="hidden sm:inline">Timeline</span>
          <button
            type="button"
            onClick={() => setPxPerSec((p) => Math.max(12, p - 8))}
            className="p-1 hover:text-white"
            title="Zoom out"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <input
            type="range"
            min={12}
            max={100}
            value={pxPerSec}
            onChange={(e) => setPxPerSec(Number(e.target.value))}
            className="w-24 accent-rose-500 cursor-pointer"
          />
          <button
            type="button"
            onClick={() => setPxPerSec((p) => Math.min(100, p + 8))}
            className="p-1 hover:text-white"
            title="Zoom in"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <span className="font-mono text-neutral-300">{formatTimecodeMs(timelineSpan)}</span>
          <button
            type="button"
            onClick={() => setPxPerSec(32)}
            title="Fit timeline"
            className="p-1 hover:text-white"
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Tracks + Ruler Area */}
      <div className="flex-1 flex min-h-0">
        {/* Left Track Icons Gutter */}
        <div className="w-12 shrink-0 bg-[#0f070a] border-r border-white/10 flex flex-col pt-6">
          <div className="h-12 flex items-center justify-center border-b border-white/5 text-neutral-400" title="Video / Image Track">
            <Film className="w-3.5 h-3.5" />
          </div>
          <div className="h-10 flex items-center justify-center border-b border-white/5 text-neutral-400" title="Text & Stickers Track">
            <Type className="w-3.5 h-3.5" />
          </div>
          <div className="h-10 flex items-center justify-center text-neutral-400" title="Audio & Voiceover Track">
            <Music className="w-3.5 h-3.5" />
          </div>
        </div>

        {/* Scrollable Tracks Canvas */}
        <div ref={scrollRef} className="flex-1 overflow-x-auto overflow-y-hidden relative bg-[#0b0507]">
          <div style={{ width: `${trackWidthPx}px` }} className="h-full relative">
            {/* Time Ruler */}
            <div
              onPointerDown={(e) => {
                dragRef.current = { kind: "scrub" };
                const rect = scrollRef.current?.getBoundingClientRect();
                if (rect && scrollRef.current) {
                  const x = e.clientX - rect.left + scrollRef.current.scrollLeft;
                  onSeek(Math.max(0, Math.min(timelineSpan, x / pxPerSec)));
                }
              }}
              className="h-6 border-b border-white/10 relative cursor-pointer bg-[#12090d]"
            >
              {ticks.map((t) => (
                <div
                  key={t}
                  style={{ left: `${t * pxPerSec}px` }}
                  className="absolute top-0 bottom-0 border-l border-white/15 pl-1 text-[9px] font-mono text-neutral-500 flex items-center"
                >
                  {formatTimecodeMs(t)}
                </div>
              ))}
            </div>

            {/* Video / Image Track */}
            <div className="h-12 border-b border-white/5 relative">
              {project.clips.map((clip) => {
                const dur = clipDuration(clip);
                const isSel = selected?.kind === "clip" && selected.id === clip.id;
                return (
                  <div
                    key={clip.id}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      onSelect({ kind: "clip", id: clip.id });
                      dragRef.current = {
                        kind: "move-clip",
                        id: clip.id,
                        startX: e.clientX,
                        origOffset: clip.offset,
                        origTrimStart: clip.trimStart,
                        origTrimEnd: clip.trimEnd,
                        speed: clip.speed,
                        sourceDuration: clip.sourceDuration,
                      };
                    }}
                    style={{
                      left: `${clip.offset * pxPerSec}px`,
                      width: `${Math.max(24, dur * pxPerSec)}px`,
                    }}
                    className={`absolute top-1.5 bottom-1.5 rounded-md border px-2 flex items-center justify-between text-[10px] font-semibold cursor-grab active:cursor-grabbing ${
                      isSel
                        ? "bg-rose-600/45 border-rose-400 text-white shadow-glow-sm"
                        : "bg-rose-950/50 border-rose-500/30 text-neutral-200 hover:border-rose-400/60"
                    }`}
                  >
                    <div
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        onSelect({ kind: "clip", id: clip.id });
                        dragRef.current = {
                          kind: "trim-clip-start",
                          id: clip.id,
                          startX: e.clientX,
                          origOffset: clip.offset,
                          origTrimStart: clip.trimStart,
                          origTrimEnd: clip.trimEnd,
                          speed: clip.speed,
                          sourceDuration: clip.sourceDuration,
                        };
                      }}
                      className="absolute left-0 top-0 bottom-0 w-2 cursor-ew-resize hover:bg-white/30 rounded-l"
                    />
                    <span className="truncate pl-1">{clip.name}</span>
                    <span className="text-[9px] font-mono opacity-80 pr-1">{dur.toFixed(1)}s</span>
                    <div
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        onSelect({ kind: "clip", id: clip.id });
                        dragRef.current = {
                          kind: "trim-clip-end",
                          id: clip.id,
                          startX: e.clientX,
                          origOffset: clip.offset,
                          origTrimStart: clip.trimStart,
                          origTrimEnd: clip.trimEnd,
                          speed: clip.speed,
                          sourceDuration: clip.sourceDuration,
                        };
                      }}
                      className="absolute right-0 top-0 bottom-0 w-2 cursor-ew-resize hover:bg-white/30 rounded-r"
                    />
                  </div>
                );
              })}
            </div>

            {/* Text & Stickers Track */}
            <div className="h-10 border-b border-white/5 relative">
              {project.texts.map((t) => {
                const isSel = selected?.kind === "text" && selected.id === t.id;
                return (
                  <div
                    key={t.id}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      onSelect({ kind: "text", id: t.id });
                      dragRef.current = {
                        kind: "move-text",
                        id: t.id,
                        startX: e.clientX,
                        origOffset: t.offset,
                        origDuration: t.duration,
                      };
                    }}
                    style={{
                      left: `${t.offset * pxPerSec}px`,
                      width: `${Math.max(20, t.duration * pxPerSec)}px`,
                    }}
                    className={`absolute top-1.5 bottom-1.5 rounded-md border px-2 flex items-center text-[10px] font-bold cursor-grab active:cursor-grabbing ${
                      isSel
                        ? "bg-amber-500/40 border-amber-300 text-white"
                        : "bg-amber-500/20 border-amber-500/40 text-amber-200"
                    }`}
                  >
                    <span className="truncate">{t.text}</span>
                    <div
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        onSelect({ kind: "text", id: t.id });
                        dragRef.current = {
                          kind: "resize-text-end",
                          id: t.id,
                          startX: e.clientX,
                          origOffset: t.offset,
                          origDuration: t.duration,
                        };
                      }}
                      className="absolute right-0 top-0 bottom-0 w-2 cursor-ew-resize hover:bg-white/30 rounded-r"
                    />
                  </div>
                );
              })}

              {project.stickers.map((s) => {
                const isSel = selected?.kind === "sticker" && selected.id === s.id;
                return (
                  <div
                    key={s.id}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      onSelect({ kind: "sticker", id: s.id });
                      dragRef.current = {
                        kind: "move-sticker",
                        id: s.id,
                        startX: e.clientX,
                        origOffset: s.offset,
                        origDuration: s.duration,
                      };
                    }}
                    style={{
                      left: `${s.offset * pxPerSec}px`,
                      width: `${Math.max(20, s.duration * pxPerSec)}px`,
                    }}
                    className={`absolute top-1.5 bottom-1.5 rounded-md border px-2 flex items-center text-[10px] font-bold cursor-grab active:cursor-grabbing ${
                      isSel
                        ? "bg-purple-500/40 border-purple-300 text-white"
                        : "bg-purple-500/20 border-purple-500/40 text-purple-200"
                    }`}
                  >
                    <span className="truncate">
                      {s.emoji} {s.label}
                    </span>
                    <div
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        onSelect({ kind: "sticker", id: s.id });
                        dragRef.current = {
                          kind: "resize-sticker-end",
                          id: s.id,
                          startX: e.clientX,
                          origOffset: s.offset,
                          origDuration: s.duration,
                        };
                      }}
                      className="absolute right-0 top-0 bottom-0 w-2 cursor-ew-resize hover:bg-white/30 rounded-r"
                    />
                  </div>
                );
              })}
            </div>

            {/* Audio Track */}
            <div className="h-10 relative">
              {project.audios.map((a) => {
                const dur = audioDuration(a);
                const isSel = selected?.kind === "audio" && selected.id === a.id;
                return (
                  <div
                    key={a.id}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      onSelect({ kind: "audio", id: a.id });
                      dragRef.current = {
                        kind: "move-audio",
                        id: a.id,
                        startX: e.clientX,
                        origOffset: a.offset,
                        origTrimStart: a.trimStart,
                        origTrimEnd: a.trimEnd,
                        sourceDuration: a.sourceDuration,
                      };
                    }}
                    style={{
                      left: `${a.offset * pxPerSec}px`,
                      width: `${Math.max(20, dur * pxPerSec)}px`,
                    }}
                    className={`absolute top-1.5 bottom-1.5 rounded-md border px-2 flex items-center justify-between text-[10px] font-semibold cursor-grab active:cursor-grabbing ${
                      isSel
                        ? "bg-teal-500/40 border-teal-300 text-white"
                        : "bg-teal-600/25 border-teal-500/40 text-teal-200"
                    }`}
                  >
                    <div
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        onSelect({ kind: "audio", id: a.id });
                        dragRef.current = {
                          kind: "trim-audio-start",
                          id: a.id,
                          startX: e.clientX,
                          origOffset: a.offset,
                          origTrimStart: a.trimStart,
                          origTrimEnd: a.trimEnd,
                          sourceDuration: a.sourceDuration,
                        };
                      }}
                      className="absolute left-0 top-0 bottom-0 w-2 cursor-ew-resize hover:bg-white/30 rounded-l"
                    />
                    <span className="truncate pl-1">{a.name}</span>
                    <span className="text-[9px] font-mono opacity-80 pr-1">{dur.toFixed(1)}s</span>
                    <div
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        onSelect({ kind: "audio", id: a.id });
                        dragRef.current = {
                          kind: "trim-audio-end",
                          id: a.id,
                          startX: e.clientX,
                          origOffset: a.offset,
                          origTrimStart: a.trimStart,
                          origTrimEnd: a.trimEnd,
                          sourceDuration: a.sourceDuration,
                        };
                      }}
                      className="absolute right-0 top-0 bottom-0 w-2 cursor-ew-resize hover:bg-white/30 rounded-r"
                    />
                  </div>
                );
              })}
            </div>

            {/* Global Playhead Needle */}
            <div
              style={{ left: `${currentTime * pxPerSec}px` }}
              className="absolute top-0 bottom-0 w-0.5 bg-white pointer-events-none z-20 shadow-[0_0_8px_rgba(255,255,255,0.8)]"
            >
              <div className="w-2.5 h-2.5 -ml-[4px] bg-white rounded-xs rotate-45" />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
