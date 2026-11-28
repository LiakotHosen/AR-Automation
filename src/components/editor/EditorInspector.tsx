"use client";

import {
  AspectPreset,
  clipDuration,
  EditorAudioTrack,
  EditorClip,
  EditorProjectState,
  EditorStickerLayer,
  EditorTextLayer,
  FilterPreset,
  formatTimecodeMs,
  MotionType,
  SelectedEditorItem,
  TextAnimation,
  TextStyle,
  TransitionType,
} from "@/lib/editorTypes";
import {
  Crop,
  Film,
  FlipHorizontal2,
  Layers,
  Music,
  Scissors,
  Shield,
  Smile,
  Trash2,
  Type,
  Volume2,
  VolumeX,
} from "lucide-react";

interface EditorInspectorProps {
  project: EditorProjectState;
  totalDuration: number;
  selected: SelectedEditorItem;
  onClearSelection: () => void;
  onUpdateProject: (patch: Partial<EditorProjectState>) => void;
  onUpdateClip: (id: string, patch: Partial<EditorClip>) => void;
  onUpdateAudio: (id: string, patch: Partial<EditorAudioTrack>) => void;
  onUpdateText: (id: string, patch: Partial<EditorTextLayer>) => void;
  onUpdateSticker: (id: string, patch: Partial<EditorStickerLayer>) => void;
  onDeleteSelected: () => void;
  onSplitAtPlayhead: () => void;
}

const ASPECT_OPTIONS: AspectPreset[] = ["original", "9:16", "16:9", "1:1", "4:5"];

export function EditorInspector({
  project,
  totalDuration,
  selected,
  onClearSelection,
  onUpdateProject,
  onUpdateClip,
  onUpdateAudio,
  onUpdateText,
  onUpdateSticker,
  onDeleteSelected,
  onSplitAtPlayhead,
}: EditorInspectorProps) {
  const selectedClip =
    selected?.kind === "clip"
      ? project.clips.find((c) => c.id === selected.id)
      : undefined;
  const selectedAudio =
    selected?.kind === "audio"
      ? project.audios.find((a) => a.id === selected.id)
      : undefined;
  const selectedText =
    selected?.kind === "text"
      ? project.texts.find((t) => t.id === selected.id)
      : undefined;
  const selectedSticker =
    selected?.kind === "sticker"
      ? project.stickers.find((s) => s.id === selected.id)
      : undefined;

  return (
    <aside className="w-full lg:w-72 xl:w-80 shrink-0 bg-[#12090d] border-l border-white/10 flex flex-col overflow-y-auto">
      {/* Inspector Header */}
      <div className="h-10 px-4 border-b border-white/10 flex items-center justify-between shrink-0">
        <span className="text-xs font-semibold text-white">
          {selectedClip
            ? "Clip Inspector"
            : selectedText
              ? "Text Inspector"
              : selectedAudio
                ? "Audio Inspector"
                : selectedSticker
                  ? "Sticker Inspector"
                  : "Project"}
        </span>
        {selected && (
          <button
            type="button"
            onClick={onClearSelection}
            className="text-[11px] text-rose-400 hover:underline"
          >
            Project info
          </button>
        )}
      </div>

      <div className="p-4 space-y-5 text-xs">
        {/* DEFAULT PROJECT VIEW */}
        {!selectedClip && !selectedAudio && !selectedText && !selectedSticker && (
          <>
            <div className="space-y-2.5">
              <div className="flex items-center gap-2 text-neutral-300 font-medium">
                <Crop className="w-3.5 h-3.5 text-neutral-400" />
                <span>Canvas</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {ASPECT_OPTIONS.map((opt) => {
                  const active = project.aspect === opt;
                  return (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => onUpdateProject({ aspect: opt })}
                      className={`py-2 px-3 rounded-lg border text-xs font-medium transition ${
                        active
                          ? "bg-rose-500/20 border-rose-500 text-rose-300"
                          : "bg-black/30 border-white/10 text-neutral-300 hover:bg-white/[0.04]"
                      }`}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2.5">
              <span className="block text-neutral-300 font-medium">Export Resolution</span>
              <div className="grid grid-cols-2 gap-2">
                {([720, 1080] as const).map((res) => (
                  <button
                    key={res}
                    type="button"
                    onClick={() => onUpdateProject({ resolution: res })}
                    className={`py-2 rounded-lg border text-xs font-medium transition ${
                      project.resolution === res
                        ? "bg-rose-500/20 border-rose-500 text-rose-300"
                        : "bg-black/30 border-white/10 text-neutral-300 hover:bg-white/[0.04]"
                    }`}
                  >
                    {res}p HD
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between py-1">
              <span className="text-neutral-300">Reels Safe Zone Guide</span>
              <button
                type="button"
                role="switch"
                aria-checked={project.safeZones}
                onClick={() => onUpdateProject({ safeZones: !project.safeZones })}
                className={`w-9 h-5 rounded-full transition relative ${
                  project.safeZones ? "bg-rose-500" : "bg-white/15"
                }`}
              >
                <span
                  className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition-transform ${
                    project.safeZones ? "left-4.5" : "left-0.5"
                  }`}
                />
              </button>
            </div>

            <div className="pt-2 border-t border-white/10 space-y-2.5">
              <div className="flex items-center gap-2 text-neutral-300 font-medium">
                <Layers className="w-3.5 h-3.5 text-neutral-400" />
                <span>Project details</span>
              </div>
              <div className="space-y-2 text-[11px]">
                <div className="flex justify-between">
                  <span className="text-neutral-400">Duration</span>
                  <span className="font-mono text-neutral-200">{formatTimecodeMs(totalDuration)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-neutral-400">Clips</span>
                  <span className="font-mono text-neutral-200">{project.clips.length}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-neutral-400">Audio tracks</span>
                  <span className="font-mono text-neutral-200">{project.audios.length}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-neutral-400">Text layers</span>
                  <span className="font-mono text-neutral-200">
                    {project.texts.length + project.stickers.length}
                  </span>
                </div>
              </div>
            </div>
          </>
        )}

        {/* SELECTED CLIP INSPECTOR */}
        {selectedClip && (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/10">
              <div className="flex items-center gap-2 min-w-0">
                <Film className="w-4 h-4 text-rose-400 shrink-0" />
                <span className="font-semibold text-white truncate">{selectedClip.name}</span>
              </div>
              <span className="font-mono text-[10px] text-neutral-400 shrink-0">
                {clipDuration(selectedClip).toFixed(1)}s
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={onSplitAtPlayhead}
                className="py-1.5 px-2 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-[11px] font-medium text-white flex items-center justify-center gap-1.5"
              >
                <Scissors className="w-3.5 h-3.5 text-rose-400" /> Split
              </button>
              <button
                type="button"
                onClick={onDeleteSelected}
                className="py-1.5 px-2 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-[11px] font-medium text-rose-300 flex items-center justify-center gap-1.5"
              >
                <Trash2 className="w-3.5 h-3.5" /> Delete
              </button>
            </div>

            {/* Speed & Audio */}
            {selectedClip.type === "video" && (
              <div className="space-y-3 p-3 rounded-xl bg-black/30 border border-white/10">
                <div>
                  <div className="flex justify-between text-[11px] mb-1">
                    <span className="text-neutral-400">Speed</span>
                    <span className="font-mono text-white">{selectedClip.speed}x</span>
                  </div>
                  <input
                    type="range"
                    min={0.25}
                    max={3}
                    step={0.25}
                    value={selectedClip.speed}
                    onChange={(e) =>
                      onUpdateClip(selectedClip.id, { speed: Number(e.target.value) })
                    }
                    className="w-full accent-rose-500 cursor-pointer"
                  />
                </div>

                <div>
                  <div className="flex justify-between items-center text-[11px] mb-1">
                    <span className="text-neutral-400">Clip Volume</span>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateClip(selectedClip.id, { muted: !selectedClip.muted })
                      }
                      className="text-neutral-300 hover:text-white flex items-center gap-1"
                    >
                      {selectedClip.muted ? (
                        <VolumeX className="w-3.5 h-3.5 text-rose-400" />
                      ) : (
                        <Volume2 className="w-3.5 h-3.5 text-emerald-400" />
                      )}
                      <span className="font-mono">
                        {selectedClip.muted ? "Muted" : `${Math.round(selectedClip.volume * 100)}%`}
                      </span>
                    </button>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={2}
                    step={0.05}
                    value={selectedClip.muted ? 0 : selectedClip.volume}
                    onChange={(e) =>
                      onUpdateClip(selectedClip.id, {
                        volume: Number(e.target.value),
                        muted: Number(e.target.value) === 0,
                      })
                    }
                    className="w-full accent-rose-500 cursor-pointer"
                  />
                </div>
              </div>
            )}

            {/* Transform */}
            <div className="space-y-2.5 p-3 rounded-xl bg-black/30 border border-white/10">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-white">Transform & Fit</span>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateClip(selectedClip.id, { flipH: !selectedClip.flipH })
                  }
                  className={`px-2 py-0.5 rounded border text-[10px] flex items-center gap-1 ${
                    selectedClip.flipH
                      ? "bg-rose-500/20 border-rose-500 text-rose-300"
                      : "border-white/10 text-neutral-400"
                  }`}
                >
                  <FlipHorizontal2 className="w-3 h-3" /> Flip
                </button>
              </div>

              <div className="flex items-center justify-between text-[11px]">
                <span className="text-neutral-400">Blur BG Fill (9:16)</span>
                <input
                  type="checkbox"
                  checked={selectedClip.blurBg}
                  onChange={(e) =>
                    onUpdateClip(selectedClip.id, { blurBg: e.target.checked })
                  }
                  className="accent-rose-500 cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between text-[11px]">
                  <span className="text-neutral-400">Scale</span>
                  <span className="font-mono text-white">{selectedClip.zoom.toFixed(2)}x</span>
                </div>
                <input
                  type="range"
                  min={0.5}
                  max={2.5}
                  step={0.05}
                  value={selectedClip.zoom}
                  onChange={(e) =>
                    onUpdateClip(selectedClip.id, { zoom: Number(e.target.value) })
                  }
                  className="w-full accent-rose-500"
                />
              </div>

              <div>
                <div className="flex justify-between text-[11px]">
                  <span className="text-neutral-400">Rotation</span>
                  <span className="font-mono text-white">{selectedClip.rotation}°</span>
                </div>
                <input
                  type="range"
                  min={-180}
                  max={180}
                  step={1}
                  value={selectedClip.rotation}
                  onChange={(e) =>
                    onUpdateClip(selectedClip.id, { rotation: Number(e.target.value) })
                  }
                  className="w-full accent-rose-500"
                />
              </div>

              <div>
                <div className="flex justify-between text-[11px]">
                  <span className="text-neutral-400">Opacity</span>
                  <span className="font-mono text-white">{Math.round(selectedClip.opacity * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0.1}
                  max={1}
                  step={0.05}
                  value={selectedClip.opacity}
                  onChange={(e) =>
                    onUpdateClip(selectedClip.id, { opacity: Number(e.target.value) })
                  }
                  className="w-full accent-rose-500"
                />
              </div>
            </div>

            {/* Motion, Color & Transition */}
            <div className="space-y-2.5 p-3 rounded-xl bg-black/30 border border-white/10">
              <div>
                <label className="block text-[11px] text-neutral-400 mb-1">Camera Motion</label>
                <select
                  value={selectedClip.motion}
                  onChange={(e) =>
                    onUpdateClip(selectedClip.id, {
                      motion: e.target.value as MotionType,
                    })
                  }
                  className="w-full p-2 rounded-lg bg-[#160b10] border border-white/10 text-xs text-white"
                >
                  <option value="none">None (Static)</option>
                  <option value="zoom-in">Zoom In (Ken Burns)</option>
                  <option value="zoom-out">Zoom Out</option>
                  <option value="pan-left">Pan Left</option>
                  <option value="pan-right">Pan Right</option>
                  <option value="shake">Camera Shake</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] text-neutral-400 mb-1">Color Filter</label>
                <select
                  value={selectedClip.filter}
                  onChange={(e) =>
                    onUpdateClip(selectedClip.id, {
                      filter: e.target.value as FilterPreset,
                    })
                  }
                  className="w-full p-2 rounded-lg bg-[#160b10] border border-white/10 text-xs text-white"
                >
                  <option value="none">Original</option>
                  <option value="cinematic">Cinematic Contrast</option>
                  <option value="warm">Warm Golden</option>
                  <option value="cool">Cool Moody</option>
                  <option value="vivid">Vivid Boost</option>
                  <option value="noir">Noir B&amp;W</option>
                  <option value="hdr">Clean HDR</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] text-neutral-400 mb-1">Intro Transition</label>
                <select
                  value={selectedClip.transition}
                  onChange={(e) =>
                    onUpdateClip(selectedClip.id, {
                      transition: e.target.value as TransitionType,
                    })
                  }
                  className="w-full p-2 rounded-lg bg-[#160b10] border border-white/10 text-xs text-white"
                >
                  <option value="none">None</option>
                  <option value="fade">Crossfade</option>
                  <option value="slide-left">Slide In</option>
                  <option value="zoom">Zoom Pop</option>
                </select>
              </div>

              <div className="flex items-center justify-between pt-1">
                <span className="text-[11px] text-neutral-300 flex items-center gap-1.5">
                  <Shield className="w-3.5 h-3.5 text-rose-400" /> AI Face Blur
                </span>
                <input
                  type="checkbox"
                  checked={selectedClip.faceBlur}
                  onChange={(e) =>
                    onUpdateClip(selectedClip.id, { faceBlur: e.target.checked })
                  }
                  className="accent-rose-500 cursor-pointer"
                />
              </div>
            </div>
          </div>
        )}

        {/* SELECTED TEXT INSPECTOR */}
        {selectedText && (
          <div className="space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-white/10">
              <div className="flex items-center gap-2">
                <Type className="w-4 h-4 text-amber-400" />
                <span className="font-semibold text-white">Text Layer</span>
              </div>
              <button
                type="button"
                onClick={onDeleteSelected}
                className="p-1 text-rose-400 hover:bg-rose-500/15 rounded"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>

            <div>
              <label className="block text-[11px] text-neutral-400 mb-1">Text Content</label>
              <textarea
                rows={2}
                value={selectedText.text}
                onChange={(e) =>
                  onUpdateText(selectedText.id, { text: e.target.value })
                }
                className="w-full p-2 rounded-lg bg-black/40 border border-white/10 text-xs text-white"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] text-neutral-400 mb-1">Style</label>
                <select
                  value={selectedText.style}
                  onChange={(e) =>
                    onUpdateText(selectedText.id, {
                      style: e.target.value as TextStyle,
                    })
                  }
                  className="w-full p-2 rounded-lg bg-[#160b10] border border-white/10 text-xs text-white"
                >
                  <option value="hormozi">Hormozi Yellow</option>
                  <option value="neon">Neon Glow</option>
                  <option value="outline">Bold Outline</option>
                  <option value="box">Label Box</option>
                  <option value="plain">Classic</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-neutral-400 mb-1">Animation</label>
                <select
                  value={selectedText.animation}
                  onChange={(e) =>
                    onUpdateText(selectedText.id, {
                      animation: e.target.value as TextAnimation,
                    })
                  }
                  className="w-full p-2 rounded-lg bg-[#160b10] border border-white/10 text-xs text-white"
                >
                  <option value="pop">Pop Bounce</option>
                  <option value="fade">Fade In</option>
                  <option value="slide">Slide Up</option>
                  <option value="typewriter">Typewriter</option>
                  <option value="none">None</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] text-neutral-400 mb-1">
                  Size ({selectedText.fontSize}px)
                </label>
                <input
                  type="range"
                  min={18}
                  max={90}
                  value={selectedText.fontSize}
                  onChange={(e) =>
                    onUpdateText(selectedText.id, { fontSize: Number(e.target.value) })
                  }
                  className="w-full accent-rose-500"
                />
              </div>
              <div>
                <label className="block text-[11px] text-neutral-400 mb-1">Color</label>
                <input
                  type="color"
                  value={selectedText.color}
                  onChange={(e) =>
                    onUpdateText(selectedText.id, { color: e.target.value })
                  }
                  className="w-full h-8 rounded bg-black/40 border border-white/10 cursor-pointer"
                />
              </div>
            </div>

            <p className="text-[11px] text-neutral-400">
              Tip: Drag the text directly on the preview canvas to position it anywhere.
            </p>
          </div>
        )}

        {/* SELECTED AUDIO INSPECTOR */}
        {selectedAudio && (
          <div className="space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-white/10">
              <div className="flex items-center gap-2 min-w-0">
                <Music className="w-4 h-4 text-emerald-400 shrink-0" />
                <span className="font-semibold text-white truncate">{selectedAudio.name}</span>
              </div>
              <button
                type="button"
                onClick={onDeleteSelected}
                className="p-1 text-rose-400 hover:bg-rose-500/15 rounded"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>

            <div>
              <div className="flex justify-between text-[11px] mb-1">
                <span className="text-neutral-400">Volume</span>
                <span className="font-mono text-white">
                  {selectedAudio.muted ? "Muted" : `${Math.round(selectedAudio.volume * 100)}%`}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={2}
                step={0.05}
                value={selectedAudio.muted ? 0 : selectedAudio.volume}
                onChange={(e) =>
                  onUpdateAudio(selectedAudio.id, {
                    volume: Number(e.target.value),
                    muted: Number(e.target.value) === 0,
                  })
                }
                className="w-full accent-emerald-500"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] text-neutral-400 mb-1">
                  Fade In ({selectedAudio.fadeIn}s)
                </label>
                <input
                  type="range"
                  min={0}
                  max={5}
                  step={0.5}
                  value={selectedAudio.fadeIn}
                  onChange={(e) =>
                    onUpdateAudio(selectedAudio.id, { fadeIn: Number(e.target.value) })
                  }
                  className="w-full accent-emerald-500"
                />
              </div>
              <div>
                <label className="block text-[11px] text-neutral-400 mb-1">
                  Fade Out ({selectedAudio.fadeOut}s)
                </label>
                <input
                  type="range"
                  min={0}
                  max={5}
                  step={0.5}
                  value={selectedAudio.fadeOut}
                  onChange={(e) =>
                    onUpdateAudio(selectedAudio.id, { fadeOut: Number(e.target.value) })
                  }
                  className="w-full accent-emerald-500"
                />
              </div>
            </div>
          </div>
        )}

        {/* SELECTED STICKER INSPECTOR */}
        {selectedSticker && (
          <div className="space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-white/10">
              <div className="flex items-center gap-2">
                <Smile className="w-4 h-4 text-amber-400" />
                <span className="font-semibold text-white">
                  {selectedSticker.emoji} {selectedSticker.label}
                </span>
              </div>
              <button
                type="button"
                onClick={onDeleteSelected}
                className="p-1 text-rose-400 hover:bg-rose-500/15 rounded"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>

            <div>
              <label className="block text-[11px] text-neutral-400 mb-1">
                Size ({selectedSticker.size}px)
              </label>
              <input
                type="range"
                min={28}
                max={180}
                value={selectedSticker.size}
                onChange={(e) =>
                  onUpdateSticker(selectedSticker.id, { size: Number(e.target.value) })
                }
                className="w-full accent-rose-500"
              />
            </div>

            <div>
              <label className="block text-[11px] text-neutral-400 mb-1">
                Rotation ({selectedSticker.rotation}°)
              </label>
              <input
                type="range"
                min={-180}
                max={180}
                value={selectedSticker.rotation}
                onChange={(e) =>
                  onUpdateSticker(selectedSticker.id, { rotation: Number(e.target.value) })
                }
                className="w-full accent-rose-500"
              />
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
