export type AspectPreset = "original" | "9:16" | "16:9" | "1:1" | "4:5";
export type MotionType = "none" | "zoom-in" | "zoom-out" | "pan-left" | "pan-right" | "shake";
export type FilterPreset = "none" | "cinematic" | "warm" | "cool" | "vivid" | "noir" | "hdr";
export type TransitionType = "none" | "fade" | "slide-left" | "zoom";
export type TextAnimation = "none" | "fade" | "pop" | "slide" | "typewriter";
export type TextStyle = "plain" | "neon" | "outline" | "box" | "hormozi";

export interface EditorMediaAsset {
  id: string;
  name: string;
  src: string;
  type: "video" | "image";
  duration: number;
}

export interface EditorClip {
  id: string;
  name: string;
  src: string;
  type: "video" | "image";
  trimStart: number;
  trimEnd: number;
  sourceDuration: number;
  offset: number;
  volume: number; // 0 to 2
  muted: boolean;
  speed: number; // 0.25 to 4
  opacity: number; // 0 to 1
  zoom: number; // 0.5 to 3
  x: number; // -0.5 to 0.5 normalized pan
  y: number; // -0.5 to 0.5 normalized pan
  rotation: number; // -180 to 180 deg
  flipH: boolean;
  motion: MotionType;
  filter: FilterPreset;
  transition: TransitionType;
  transitionDuration: number;
  faceBlur: boolean;
  blurMode: "blur" | "mosaic";
  blurBg: boolean;
}

export interface EditorAudioTrack {
  id: string;
  name: string;
  src: string;
  trimStart: number;
  trimEnd: number;
  sourceDuration: number;
  offset: number;
  volume: number; // 0 to 2
  muted: boolean;
  fadeIn: number; // seconds
  fadeOut: number; // seconds
  isVoiceover?: boolean;
}

export interface EditorTextLayer {
  id: string;
  text: string;
  offset: number;
  duration: number;
  x: number; // 0 to 1
  y: number; // 0 to 1
  fontSize: number;
  color: string;
  fontFamily: string;
  animation: TextAnimation;
  style: TextStyle;
}

export interface EditorStickerLayer {
  id: string;
  emoji: string;
  label: string;
  offset: number;
  duration: number;
  x: number; // 0 to 1
  y: number; // 0 to 1
  size: number;
  rotation: number;
}

export interface EditorProjectState {
  title: string;
  aspect: AspectPreset;
  resolution: 720 | 1080;
  safeZones: boolean;
  assets: EditorMediaAsset[];
  clips: EditorClip[];
  audios: EditorAudioTrack[];
  texts: EditorTextLayer[];
  stickers: EditorStickerLayer[];
}

export type SelectedEditorItem = {
  kind: "clip" | "audio" | "text" | "sticker";
  id: string;
} | null;

export const FILTER_CSS_MAP: Record<FilterPreset, string> = {
  none: "none",
  cinematic: "contrast(1.18) brightness(0.96) saturate(1.18)",
  warm: "sepia(0.28) saturate(1.22) hue-rotate(-6deg) brightness(1.04)",
  cool: "saturate(0.9) contrast(1.08) hue-rotate(15deg) brightness(0.98)",
  vivid: "saturate(1.55) contrast(1.12)",
  noir: "grayscale(1) contrast(1.35)",
  hdr: "brightness(1.07) contrast(1.14) saturate(1.12)",
};

export const INITIAL_PROJECT: EditorProjectState = {
  title: "Untitled project",
  aspect: "9:16",
  resolution: 1080,
  safeZones: false,
  assets: [],
  clips: [],
  audios: [],
  texts: [],
  stickers: [],
};

export function clipDuration(clip: EditorClip): number {
  return Math.max(0.2, (clip.trimEnd - clip.trimStart) / Math.max(0.25, clip.speed));
}

export function audioDuration(audio: EditorAudioTrack): number {
  return Math.max(0.2, audio.trimEnd - audio.trimStart);
}

export function createEditorId(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Math.floor(Math.random() * 1e9)}`;
}

export function formatTimecodeMs(seconds: number): string {
  const safe = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
  const mins = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  const tenths = Math.floor((safe % 1) * 10);
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}.${tenths}`;
}
