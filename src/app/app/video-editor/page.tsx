"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AspectPreset,
  audioDuration,
  clipDuration,
  createEditorId,
  EditorAudioTrack,
  EditorClip,
  EditorMediaAsset,
  EditorProjectState,
  EditorStickerLayer,
  EditorTextLayer,
  FILTER_CSS_MAP,
  FilterPreset,
  formatTimecodeMs,
  INITIAL_PROJECT,
  MotionType,
  SelectedEditorItem,
  TransitionType,
} from "@/lib/editorTypes";
import {
  clearEditorProject,
  loadEditorProject,
  saveEditorProject,
} from "@/lib/editorDb";
import { EditorInspector } from "@/components/editor/EditorInspector";
import { EditorTimeline } from "@/components/editor/EditorTimeline";
import { deductToken, getAppState, saveAppState } from "@/lib/store";
import { saveMediaBlob } from "@/lib/mediaBlobDb";
import { getPlatformConfig } from "@/lib/config";
import { FacebookIcon } from "@/components/icons/SocialIcons";
import {
  ArrowLeft,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  Film,
  FolderPlus,
  Layers,
  Library,
  Loader2,
  Maximize2,
  MessageCircle,
  Mic,
  Music,
  Palette,
  Pause,
  Play,
  Plus,
  Redo2,
  RotateCcw,
  RotateCw,
  Shield,
  Smile,
  Sparkles,
  Trash2,
  Type,
  Undo2,
  Upload,
  Wand2,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";

type ToolTab =
  | "auto"
  | "media"
  | "audio"
  | "text"
  | "voiceover"
  | "transitions"
  | "effects"
  | "stickers";

const RAIL_ITEMS: ReadonlyArray<{
  id: ToolTab;
  label: string;
  icon: typeof Film;
}> = [
  { id: "auto", label: "Auto Clip", icon: Wand2 },
  { id: "media", label: "Media", icon: Film },
  { id: "audio", label: "Audio", icon: Music },
  { id: "text", label: "Text", icon: Type },
  { id: "voiceover", label: "Voiceover", icon: Mic },
  { id: "transitions", label: "Transitions", icon: Layers },
  { id: "effects", label: "Effects", icon: Palette },
  { id: "stickers", label: "Stickers", icon: Smile },
];

const STICKER_PRESETS = [
  { emoji: "🔥", label: "Viral Fire" },
  { emoji: "💯", label: "100%" },
  { emoji: "⚡", label: "Energy" },
  { emoji: "👀", label: "Look" },
  { emoji: "👇", label: "Below" },
  { emoji: "✅", label: "Verified" },
  { emoji: "🎬", label: "Cinema" },
  { emoji: "🚀", label: "Boost" },
  { emoji: "💥", label: "Impact" },
  { emoji: "❤️", label: "Love" },
  { emoji: "⭐", label: "Star" },
  { emoji: "🎧", label: "Audio" },
];

function probeMediaDuration(url: string, kind: "video" | "audio"): Promise<number> {
  return new Promise((resolve) => {
    const el = document.createElement(kind);
    el.preload = "metadata";
    el.src = url;
    const done = (val: number) => {
      el.removeAttribute("src");
      resolve(val);
    };
    const t = setTimeout(() => done(10), 4000);
    el.onloadedmetadata = () => {
      clearTimeout(t);
      done(Number.isFinite(el.duration) && el.duration > 0 ? el.duration : 10);
    };
    el.onerror = () => {
      clearTimeout(t);
      done(10);
    };
  });
}

export default function VideoEditorPage() {
  const router = useRouter();
  const [project, setProject] = useState<EditorProjectState>(INITIAL_PROJECT);
  const [undoStack, setUndoStack] = useState<EditorProjectState[]>([]);
  const [redoStack, setRedoStack] = useState<EditorProjectState[]>([]);
  const [activeTab, setActiveTab] = useState<ToolTab>("media");
  const [selected, setSelected] = useState<SelectedEditorItem>(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [canvasZoom, setCanvasZoom] = useState(100);
  const [snapEnabled, setSnapEnabled] = useState(true);
  const [loopEnabled, setLoopEnabled] = useState(false);

  // Library modal & notifications
  const [showLibraryModal, setShowLibraryModal] = useState(false);
  const [libraryItems, setLibraryItems] = useState<
    Array<{ id: string; name: string; url: string; mime_type: string; duration?: number }>
  >([]);
  const [toast, setToast] = useState<string | null>(null);
  const [platformCfg, setPlatformCfg] = useState(getPlatformConfig());

  // Voiceover & TTS state
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [ttsText, setTtsText] = useState("");
  const [ttsVoice, setTtsVoice] = useState("21m00Tcm4TlvDq8ikWAM");
  const [generatingTts, setGeneratingTts] = useState(false);

  // Auto-Assembler state
  const [autoUrl, setAutoUrl] = useState("");
  const [autoTimestamps, setAutoTimestamps] = useState("00:05 - 00:20\n00:35 - 00:50");
  const [autoTransition, setAutoTransition] = useState<TransitionType>("fade");

  // Export state
  const [isExporting, setIsExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [exportedUrl, setExportedUrl] = useState<string | null>(null);
  const [exportedFile, setExportedFile] = useState<File | null>(null);

  // Media & Canvas Refs
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const audioInputRef = useRef<HTMLInputElement | null>(null);
  const videoElMapRef = useRef<Map<string, HTMLVideoElement>>(new Map());
  const imageElMapRef = useRef<Map<string, HTMLImageElement>>(new Map());
  const audioElMapRef = useRef<Map<string, HTMLAudioElement>>(new Map());
  const audioCtxRef = useRef<AudioContext | null>(null);
  const audioDestRef = useRef<MediaStreamAudioDestinationNode | null>(null);
  const connectedNodesRef = useRef<WeakSet<HTMLMediaElement>>(new WeakSet());
  const gainNodeMapRef = useRef<Map<string, GainNode>>(new Map());
  const micRecorderRef = useRef<MediaRecorder | null>(null);
  const micChunksRef = useRef<Blob[]>([]);
  const micTimerRef = useRef<number | null>(null);
  const canvasDragRef = useRef<{
    kind: "text" | "sticker";
    id: string;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);

  const hydratedRef = useRef(false);
  const projectRef = useRef(project);
  const timeRef = useRef(currentTime);
  const playingRef = useRef(isPlaying);
  const selectedRef = useRef(selected);

  useEffect(() => {
    projectRef.current = project;
  }, [project]);
  useEffect(() => {
    timeRef.current = currentTime;
  }, [currentTime]);
  useEffect(() => {
    playingRef.current = isPlaying;
  }, [isPlaying]);
  useEffect(() => {
    selectedRef.current = selected;
  }, [selected]);

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  // Total duration across all tracks
  const totalDuration = Math.max(
    0,
    ...project.clips.map((c) => c.offset + clipDuration(c)),
    ...project.audios.map((a) => a.offset + audioDuration(a)),
    ...project.texts.map((t) => t.offset + t.duration),
    ...project.stickers.map((s) => s.offset + s.duration)
  );
  const safeDuration = Math.max(0.1, totalDuration);

  // Load saved IndexedDB project + Media Library + Platform config
  useEffect(() => {
    const t = window.setTimeout(() => {
      setPlatformCfg(getPlatformConfig());
      const app = getAppState();
      setLibraryItems(app.mediaFiles);
    }, 0);

    const onCfg = () => setPlatformCfg(getPlatformConfig());
    const onApp = () => setLibraryItems(getAppState().mediaFiles);
    window.addEventListener("platform_config_updated", onCfg);
    window.addEventListener("app_state_updated", onApp);

    void (async () => {
      const saved = await loadEditorProject();
      if (saved && (saved.clips.length > 0 || saved.assets.length > 0 || saved.texts.length > 0)) {
        // Skip expired blob URLs if needed; non-blob assets survive seamlessly
        setProject(saved);
      }
      hydratedRef.current = true;
    })();

    return () => {
      window.clearTimeout(t);
      window.removeEventListener("platform_config_updated", onCfg);
      window.removeEventListener("app_state_updated", onApp);
    };
  }, []);

  // Auto-save to IndexedDB
  useEffect(() => {
    if (!hydratedRef.current) return;
    const timer = setTimeout(() => {
      void saveEditorProject(project);
    }, 500);
    return () => clearTimeout(timer);
  }, [project]);

  // History helpers
  const commitProject = useCallback(
    (updater: (prev: EditorProjectState) => EditorProjectState) => {
      setProject((prev) => {
        const next = updater(prev);
        setUndoStack((u) => [...u.slice(-24), prev]);
        setRedoStack([]);
        return next;
      });
    },
    []
  );

  const handleUndo = useCallback(() => {
    setUndoStack((u) => {
      if (u.length === 0) return u;
      const previous = u[u.length - 1];
      setRedoStack((r) => [...r, projectRef.current]);
      setProject(previous);
      return u.slice(0, -1);
    });
  }, []);

  const handleRedo = useCallback(() => {
    setRedoStack((r) => {
      if (r.length === 0) return r;
      const next = r[r.length - 1];
      setUndoStack((u) => [...u, projectRef.current]);
      setProject(next);
      return r.slice(0, -1);
    });
  }, []);

  // AudioContext routing for live preview & mixed export
  const ensureAudioGraph = useCallback(() => {
    if (!audioCtxRef.current) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      const dest = ctx.createMediaStreamDestination();
      audioCtxRef.current = ctx;
      audioDestRef.current = dest;
    }
    if (audioCtxRef.current.state === "suspended") {
      void audioCtxRef.current.resume();
    }
    return { ctx: audioCtxRef.current, dest: audioDestRef.current! };
  }, []);

  const attachElementToAudioGraph = useCallback(
    (id: string, el: HTMLMediaElement, connectSpeakers: boolean) => {
      const { ctx, dest } = ensureAudioGraph();
      if (connectedNodesRef.current.has(el)) {
        return gainNodeMapRef.current.get(id);
      }
      try {
        const source = ctx.createMediaElementSource(el);
        const gain = ctx.createGain();
        source.connect(gain);
        gain.connect(dest);
        if (connectSpeakers) {
          gain.connect(ctx.destination);
        }
        connectedNodesRef.current.add(el);
        gainNodeMapRef.current.set(id, gain);
        return gain;
      } catch {
        return undefined;
      }
    },
    [ensureAudioGraph]
  );

  // Canvas Dimensions
  const getCanvasDimensions = useCallback(
    (proj: EditorProjectState) => {
      const base = proj.resolution === 1080 ? 1080 : 720;
      if (proj.aspect === "16:9") return { width: Math.round((base * 16) / 9), height: base };
      if (proj.aspect === "9:16") return { width: Math.round((base * 9) / 16), height: base };
      if (proj.aspect === "1:1") return { width: base, height: base };
      if (proj.aspect === "4:5") return { width: Math.round((base * 4) / 5), height: base };
      // original: infer from first video/image or default 16:9
      const first = proj.clips[0];
      if (first) {
        const vid = videoElMapRef.current.get(first.id);
        if (vid && vid.videoWidth > 0 && vid.videoHeight > 0) {
          const w = Math.min(1280, vid.videoWidth);
          return { width: w, height: Math.round((w * vid.videoHeight) / vid.videoWidth) };
        }
        const img = imageElMapRef.current.get(first.id);
        if (img && img.naturalWidth > 0 && img.naturalHeight > 0) {
          const w = Math.min(1280, img.naturalWidth);
          return { width: w, height: Math.round((w * img.naturalHeight) / img.naturalWidth) };
        }
      }
      return { width: Math.round((base * 16) / 9), height: base };
    },
    []
  );

  // Sync media element playback & volumes at timestamp `t`
  const syncMediaAtTime = useCallback(
    (t: number, playing: boolean, exporting: boolean) => {
      const proj = projectRef.current;

      // Sync video clips
      for (const clip of proj.clips) {
        if (clip.type !== "video") continue;
        let vid = videoElMapRef.current.get(clip.id);
        if (!vid) {
          vid = document.createElement("video");
          vid.src = clip.src;
          vid.crossOrigin = clip.src.startsWith("blob:") ? null : "anonymous";
          vid.playsInline = true;
          vid.preload = "auto";
          videoElMapRef.current.set(clip.id, vid);
        }

        const dur = clipDuration(clip);
        const isActive = t >= clip.offset && t <= clip.offset + dur;
        if (isActive) {
          const targetVidTime = clip.trimStart + (t - clip.offset) * clip.speed;
          vid.playbackRate = clip.speed;

          // Route audio through AudioContext when playing/exporting
          if (playing || exporting) {
            const gain = attachElementToAudioGraph(clip.id, vid, !exporting);
            if (gain) {
              gain.gain.value = clip.muted ? 0 : clip.volume;
            }
          }

          if (Math.abs(vid.currentTime - targetVidTime) > (playing ? 0.35 : 0.08)) {
            vid.currentTime = Math.min(clip.sourceDuration || 9999, Math.max(0, targetVidTime));
          }
          if (playing && vid.paused) {
            void vid.play().catch(() => undefined);
          } else if (!playing && !vid.paused) {
            vid.pause();
          }
        } else if (!vid.paused) {
          vid.pause();
        }
      }

      // Sync audio tracks
      for (const audio of proj.audios) {
        let el = audioElMapRef.current.get(audio.id);
        if (!el) {
          el = document.createElement("audio");
          el.src = audio.src;
          el.crossOrigin = audio.src.startsWith("blob:") ? null : "anonymous";
          el.preload = "auto";
          audioElMapRef.current.set(audio.id, el);
        }

        const dur = audioDuration(audio);
        const isActive = t >= audio.offset && t <= audio.offset + dur;
        if (isActive && (playing || exporting)) {
          const localTime = t - audio.offset;
          const targetAudioTime = audio.trimStart + localTime;
          if (Math.abs(el.currentTime - targetAudioTime) > 0.3) {
            el.currentTime = Math.max(0, targetAudioTime);
          }
          let envVol = audio.muted ? 0 : audio.volume;
          if (audio.fadeIn > 0 && localTime < audio.fadeIn) {
            envVol *= localTime / audio.fadeIn;
          }
          if (audio.fadeOut > 0 && dur - localTime < audio.fadeOut) {
            envVol *= Math.max(0, (dur - localTime) / audio.fadeOut);
          }
          const gain = attachElementToAudioGraph(audio.id, el, !exporting);
          if (gain) {
            gain.gain.value = Math.max(0, envVol);
          }
          if (el.paused) {
            void el.play().catch(() => undefined);
          }
        } else if (!el.paused) {
          el.pause();
        }
      }
    },
    [attachElementToAudioGraph]
  );

  // Core 60fps Canvas Render Function
  const renderCanvasAt = useCallback(
    (t: number, showGuides: boolean) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const proj = projectRef.current;
      const { width, height } = getCanvasDimensions(proj);
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }

      ctx.filter = "none";
      ctx.globalAlpha = 1;
      ctx.fillStyle = "#000000";
      ctx.fillRect(0, 0, width, height);

      // 1. Active Video / Image Clip
      const clip = proj.clips.find(
        (c) => t >= c.offset && t <= c.offset + clipDuration(c)
      );

      if (clip) {
        const dur = clipDuration(clip);
        const localT = t - clip.offset;
        const progress = Math.max(0, Math.min(1, localT / dur));

        let sourceEl: HTMLVideoElement | HTMLImageElement | null = null;
        let srcW = width;
        let srcH = height;

        if (clip.type === "video") {
          const vid = videoElMapRef.current.get(clip.id);
          if (vid && vid.readyState >= 2) {
            sourceEl = vid;
            srcW = vid.videoWidth || width;
            srcH = vid.videoHeight || height;
          }
        } else {
          let img = imageElMapRef.current.get(clip.id);
          if (!img) {
            img = new Image();
            img.crossOrigin = clip.src.startsWith("blob:") ? null : "anonymous";
            img.src = clip.src;
            imageElMapRef.current.set(clip.id, img);
          }
          if (img.complete && img.naturalWidth > 0) {
            sourceEl = img;
            srcW = img.naturalWidth;
            srcH = img.naturalHeight;
          }
        }

        const filterCss = FILTER_CSS_MAP[clip.filter] ?? "none";

        // Transition calculations
        let transAlpha = clip.opacity;
        let transOffsetX = 0;
        let transScale = 1;
        if (clip.transition !== "none" && localT < clip.transitionDuration) {
          const tp = Math.max(0, Math.min(1, localT / clip.transitionDuration));
          if (clip.transition === "fade") transAlpha *= tp;
          if (clip.transition === "slide-left") transOffsetX = (1 - tp) * width * 0.35;
          if (clip.transition === "zoom") transScale = 0.75 + 0.25 * tp;
        }

        // Motion calculations
        let motionZoom = 1;
        let motionX = 0;
        let motionY = 0;
        if (clip.motion === "zoom-in") motionZoom = 1 + 0.25 * progress;
        if (clip.motion === "zoom-out") motionZoom = 1 + 0.25 * (1 - progress);
        if (clip.motion === "pan-left") motionX = (0.5 - progress) * 45;
        if (clip.motion === "pan-right") motionX = (progress - 0.5) * 45;
        if (clip.motion === "shake") {
          motionX = Math.sin(t * 42) * 8;
          motionY = Math.cos(t * 38) * 8;
        }

        if (sourceEl) {
          const coverScale = Math.max(width / srcW, height / srcH);
          const containScale = Math.min(width / srcW, height / srcH);

          // Optional 9:16 Blur BG behind contained media
          if (clip.blurBg) {
            ctx.save();
            ctx.filter = `blur(24px) brightness(0.55) ${filterCss === "none" ? "" : filterCss}`;
            ctx.drawImage(
              sourceEl,
              (width - srcW * coverScale) / 2,
              (height - srcH * coverScale) / 2,
              srcW * coverScale,
              srcH * coverScale
            );
            ctx.restore();
          }

          ctx.save();
          ctx.globalAlpha = Math.max(0, Math.min(1, transAlpha));
          ctx.filter = filterCss;
          ctx.translate(
            width / 2 + clip.x * width + motionX + transOffsetX,
            height / 2 + clip.y * height + motionY
          );
          ctx.rotate((clip.rotation * Math.PI) / 180);
          ctx.scale(
            (clip.flipH ? -1 : 1) * clip.zoom * motionZoom * transScale,
            clip.zoom * motionZoom * transScale
          );

          const baseScale = clip.blurBg ? containScale : coverScale;
          const dw = srcW * baseScale;
          const dh = srcH * baseScale;
          ctx.drawImage(sourceEl, -dw / 2, -dh / 2, dw, dh);
          ctx.restore();
          ctx.filter = "none";

          if (clip.faceBlur) {
            ctx.save();
            ctx.fillStyle =
              clip.blurMode === "mosaic"
                ? "rgba(80, 80, 90, 0.72)"
                : "rgba(0, 0, 0, 0.48)";
            ctx.beginPath();
            ctx.arc(width * 0.5, height * 0.28, width * 0.16, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
        }
      }

      // 2. Text Overlays
      for (const txt of proj.texts) {
        if (t < txt.offset || t > txt.offset + txt.duration) continue;
        const elapsed = t - txt.offset;
        const animProg = Math.min(1, elapsed / 0.35);
        let alpha = 1;
        let scale = 1;
        let yDrift = 0;
        let displayStr = txt.text;

        if (txt.animation === "fade") alpha = animProg;
        if (txt.animation === "pop") {
          scale = animProg >= 1 ? 1 : 0.45 + animProg * 0.55 + Math.sin(animProg * Math.PI) * 0.18;
        }
        if (txt.animation === "slide") {
          yDrift = (1 - animProg) * 28;
          alpha = animProg;
        }
        if (txt.animation === "typewriter") {
          const chars = Math.max(1, Math.floor(elapsed * 18));
          displayStr = txt.text.slice(0, chars);
        }

        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
        const pxSize = Math.round(txt.fontSize * (proj.resolution === 1080 ? 1 : 0.7));
        ctx.font = `800 ${pxSize}px "${txt.fontFamily}", sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.translate(width * txt.x, height * txt.y + yDrift);
        ctx.scale(scale, scale);

        if (txt.style === "hormozi") {
          ctx.lineJoin = "round";
          ctx.lineWidth = pxSize * 0.22;
          ctx.strokeStyle = "#000000";
          ctx.fillStyle = "#FFE600";
          const upper = displayStr.toUpperCase();
          ctx.strokeText(upper, 0, 0);
          ctx.fillText(upper, 0, 0);
        } else if (txt.style === "neon") {
          ctx.shadowColor = txt.color;
          ctx.shadowBlur = 22;
          ctx.fillStyle = "#ffffff";
          ctx.fillText(displayStr, 0, 0);
        } else if (txt.style === "box") {
          const m = ctx.measureText(displayStr);
          ctx.fillStyle = "rgba(0,0,0,0.78)";
          ctx.beginPath();
          ctx.roundRect(-m.width / 2 - 18, -pxSize / 2 - 10, m.width + 36, pxSize + 20, 10);
          ctx.fill();
          ctx.fillStyle = txt.color;
          ctx.fillText(displayStr, 0, 0);
        } else if (txt.style === "outline") {
          ctx.lineJoin = "round";
          ctx.lineWidth = Math.max(4, pxSize * 0.16);
          ctx.strokeStyle = "#000000";
          ctx.strokeText(displayStr, 0, 0);
          ctx.fillStyle = txt.color;
          ctx.fillText(displayStr, 0, 0);
        } else {
          ctx.fillStyle = txt.color;
          ctx.fillText(displayStr, 0, 0);
        }

        // Selection bounding outline on preview
        if (
          showGuides &&
          selectedRef.current?.kind === "text" &&
          selectedRef.current.id === txt.id
        ) {
          const m = ctx.measureText(displayStr || "Text");
          ctx.strokeStyle = "#f43f5e";
          ctx.lineWidth = 2;
          ctx.setLineDash([6, 4]);
          ctx.strokeRect(-m.width / 2 - 14, -pxSize / 2 - 10, m.width + 28, pxSize + 20);
        }

        ctx.restore();
      }

      // 3. Stickers
      for (const st of proj.stickers) {
        if (t < st.offset || t > st.offset + st.duration) continue;
        ctx.save();
        ctx.translate(width * st.x, height * st.y);
        ctx.rotate((st.rotation * Math.PI) / 180);
        const px = Math.round(st.size * (proj.resolution === 1080 ? 1 : 0.7));
        ctx.font = `${px}px "Apple Color Emoji", "Segoe UI Emoji", sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(st.emoji, 0, 0);

        if (
          showGuides &&
          selectedRef.current?.kind === "sticker" &&
          selectedRef.current.id === st.id
        ) {
          ctx.strokeStyle = "#f43f5e";
          ctx.lineWidth = 2;
          ctx.setLineDash([6, 4]);
          ctx.strokeRect(-px / 2 - 8, -px / 2 - 8, px + 16, px + 16);
        }
        ctx.restore();
      }

      // 4. Optional Safe Zone Overlay (Preview only)
      if (showGuides && proj.safeZones) {
        ctx.save();
        ctx.strokeStyle = "rgba(244, 63, 94, 0.45)";
        ctx.lineWidth = 2;
        ctx.setLineDash([8, 6]);
        ctx.strokeRect(width * 0.08, height * 0.12, width * 0.84, height * 0.68);
        ctx.restore();
      }
    },
    [getCanvasDimensions]
  );

  // Master Animation Loop
  useEffect(() => {
    let raf = 0;
    let last = performance.now();

    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;

      let t = timeRef.current;
      if (playingRef.current) {
        t += dt;
        if (t >= safeDuration) {
          if (loopEnabled) {
            t = 0;
          } else {
            t = 0;
            setIsPlaying(false);
            playingRef.current = false;
          }
        }
        timeRef.current = t;
        setCurrentTime(t);
      }

      syncMediaAtTime(t, playingRef.current, isExporting);
      renderCanvasAt(t, !isExporting);
      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [safeDuration, loopEnabled, isExporting, syncMediaAtTime, renderCanvasAt]);

  // Helper Actions
  const appendClipFromAsset = (asset: EditorMediaAsset) => {
    const startOffset = totalDuration;
    const newClip: EditorClip = {
      id: createEditorId("clip"),
      name: asset.name,
      src: asset.src,
      type: asset.type,
      trimStart: 0,
      trimEnd: asset.duration,
      sourceDuration: asset.duration,
      offset: startOffset,
      volume: 1,
      muted: false,
      speed: 1,
      opacity: 1,
      zoom: 1,
      x: 0,
      y: 0,
      rotation: 0,
      flipH: false,
      motion: "none",
      filter: "none",
      transition: "none",
      transitionDuration: 0.6,
      faceBlur: false,
      blurMode: "mosaic",
      blurBg: project.aspect === "9:16",
    };
    commitProject((p) => ({ ...p, clips: [...p.clips, newClip] }));
    setSelected({ kind: "clip", id: newClip.id });
  };

  const handleImportFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const newAssets: EditorMediaAsset[] = [];
    for (let i = 0; i < files.length; i++) {
      const f = files[i];
      const url = URL.createObjectURL(f);
      const isImg = f.type.startsWith("image/");
      const dur = isImg ? 5 : await probeMediaDuration(url, "video");
      newAssets.push({
        id: `asset_${Date.now()}_${i}`,
        name: f.name,
        src: url,
        type: isImg ? "image" : "video",
        duration: Math.round(dur * 10) / 10,
      });
    }

    commitProject((p) => {
      let nextOffset = Math.max(
        0,
        ...p.clips.map((c) => c.offset + clipDuration(c))
      );
      const addedClips: EditorClip[] = newAssets.map((a, idx) => {
        const c: EditorClip = {
          id: `clip_${Date.now()}_${idx}`,
          name: a.name,
          src: a.src,
          type: a.type,
          trimStart: 0,
          trimEnd: a.duration,
          sourceDuration: a.duration,
          offset: nextOffset,
          volume: 1,
          muted: false,
          speed: 1,
          opacity: 1,
          zoom: 1,
          x: 0,
          y: 0,
          rotation: 0,
          flipH: false,
          motion: "none",
          filter: "none",
          transition: "none",
          transitionDuration: 0.6,
          faceBlur: false,
          blurMode: "mosaic",
          blurBg: p.aspect === "9:16",
        };
        nextOffset += a.duration;
        return c;
      });
      return {
        ...p,
        assets: [...newAssets, ...p.assets],
        clips: [...p.clips, ...addedClips],
      };
    });
    notify(`Imported ${newAssets.length} media file(s) onto timeline`);
  };

  const handleImportAudioFile = async (files: FileList | null) => {
    const f = files?.[0];
    if (!f) return;
    const url = URL.createObjectURL(f);
    const dur = await probeMediaDuration(url, "audio");
    const track: EditorAudioTrack = {
      id: `aud_${Date.now()}`,
      name: f.name,
      src: url,
      trimStart: 0,
      trimEnd: dur,
      sourceDuration: dur,
      offset: currentTime,
      volume: 1,
      muted: false,
      fadeIn: 0,
      fadeOut: 0,
    };
    commitProject((p) => ({ ...p, audios: [...p.audios, track] }));
    setSelected({ kind: "audio", id: track.id });
    notify(`Added audio track: ${f.name}`);
  };

  const handleAddTextPreset = (
    label: string,
    style: EditorTextLayer["style"]
  ) => {
    const t: EditorTextLayer = {
      id: `txt_${Date.now()}`,
      text: label,
      offset: currentTime,
      duration: 4,
      x: 0.5,
      y: style === "hormozi" ? 0.72 : 0.25,
      fontSize: 42,
      color: style === "hormozi" ? "#FFE600" : "#ffffff",
      fontFamily: "Space Grotesk",
      animation: "pop",
      style,
    };
    commitProject((p) => ({ ...p, texts: [...p.texts, t] }));
    setSelected({ kind: "text", id: t.id });
  };

  const handleAddSticker = (emoji: string, label: string) => {
    const s: EditorStickerLayer = {
      id: createEditorId("stk"),
      emoji,
      label,
      offset: currentTime,
      duration: 4,
      x: 0.5,
      y: 0.45,
      size: 72,
      rotation: 0,
    };
    commitProject((p) => ({ ...p, stickers: [...p.stickers, s] }));
    setSelected({ kind: "sticker", id: s.id });
  };

  // Split clip at playhead
  const handleSplitAtPlayhead = useCallback(() => {
    const t = timeRef.current;
    const sel = selectedRef.current;
    const proj = projectRef.current;

    const target =
      (sel?.kind === "clip" ? proj.clips.find((c) => c.id === sel.id) : null) ||
      proj.clips.find((c) => t > c.offset + 0.25 && t < c.offset + clipDuration(c) - 0.25);

    if (!target) {
      notify("Move playhead inside a clip to split it.");
      return;
    }

    const dur = clipDuration(target);
    if (t <= target.offset + 0.25 || t >= target.offset + dur - 0.25) {
      notify("Move playhead further from clip edges to split.");
      return;
    }

    const splitSourcePoint = target.trimStart + (t - target.offset) * target.speed;
    const leftClip: EditorClip = { ...target, trimEnd: Math.round(splitSourcePoint * 10) / 10 };
    const rightClip: EditorClip = {
      ...target,
      id: `clip_${Date.now()}_split`,
      trimStart: Math.round(splitSourcePoint * 10) / 10,
      offset: Math.round(t * 10) / 10,
    };

    commitProject((p) => ({
      ...p,
      clips: p.clips.flatMap((c) => (c.id === target.id ? [leftClip, rightClip] : [c])),
    }));
    setSelected({ kind: "clip", id: rightClip.id });
    notify("Clip split at playhead");
  }, [commitProject]);

  const handleDeleteSelected = useCallback(() => {
    const sel = selectedRef.current;
    if (!sel) return;
    commitProject((p) => ({
      ...p,
      clips: sel.kind === "clip" ? p.clips.filter((c) => c.id !== sel.id) : p.clips,
      audios: sel.kind === "audio" ? p.audios.filter((a) => a.id !== sel.id) : p.audios,
      texts: sel.kind === "text" ? p.texts.filter((t) => t.id !== sel.id) : p.texts,
      stickers: sel.kind === "sticker" ? p.stickers.filter((s) => s.id !== sel.id) : p.stickers,
    }));
    setSelected(null);
  }, [commitProject]);

  const handleDuplicateSelected = useCallback(() => {
    const sel = selectedRef.current;
    if (!sel) return;
    const proj = projectRef.current;
    if (sel.kind === "clip") {
      const c = proj.clips.find((x) => x.id === sel.id);
      if (!c) return;
      const copy: EditorClip = {
        ...c,
        id: `clip_${Date.now()}`,
        offset: c.offset + clipDuration(c),
      };
      commitProject((p) => ({ ...p, clips: [...p.clips, copy] }));
      setSelected({ kind: "clip", id: copy.id });
    } else if (sel.kind === "text") {
      const t = proj.texts.find((x) => x.id === sel.id);
      if (!t) return;
      const copy: EditorTextLayer = {
        ...t,
        id: `txt_${Date.now()}`,
        offset: t.offset + t.duration,
      };
      commitProject((p) => ({ ...p, texts: [...p.texts, copy] }));
      setSelected({ kind: "text", id: copy.id });
    } else if (sel.kind === "audio") {
      const a = proj.audios.find((x) => x.id === sel.id);
      if (!a) return;
      const copy: EditorAudioTrack = {
        ...a,
        id: `aud_${Date.now()}`,
        offset: a.offset + audioDuration(a),
      };
      commitProject((p) => ({ ...p, audios: [...p.audios, copy] }));
      setSelected({ kind: "audio", id: copy.id });
    } else if (sel.kind === "sticker") {
      const s = proj.stickers.find((x) => x.id === sel.id);
      if (!s) return;
      const copy: EditorStickerLayer = {
        ...s,
        id: `stk_${Date.now()}`,
        offset: s.offset + s.duration,
      };
      commitProject((p) => ({ ...p, stickers: [...p.stickers, copy] }));
      setSelected({ kind: "sticker", id: copy.id });
    }
  }, [commitProject]);

  const handleNudgeSelected = (deltaSec: number) => {
    if (!selected) return;
    commitProject((p) => ({
      ...p,
      clips:
        selected.kind === "clip"
          ? p.clips.map((c) =>
              c.id === selected.id ? { ...c, offset: Math.max(0, c.offset + deltaSec) } : c
            )
          : p.clips,
      audios:
        selected.kind === "audio"
          ? p.audios.map((a) =>
              a.id === selected.id ? { ...a, offset: Math.max(0, a.offset + deltaSec) } : a
            )
          : p.audios,
      texts:
        selected.kind === "text"
          ? p.texts.map((t) =>
              t.id === selected.id ? { ...t, offset: Math.max(0, t.offset + deltaSec) } : t
            )
          : p.texts,
      stickers:
        selected.kind === "sticker"
          ? p.stickers.map((s) =>
              s.id === selected.id ? { ...s, offset: Math.max(0, s.offset + deltaSec) } : s
            )
          : p.stickers,
    }));
  };

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

      if (e.code === "Space") {
        e.preventDefault();
        ensureAudioGraph();
        setIsPlaying((p) => !p);
      } else if (e.key.toLowerCase() === "s" && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        handleSplitAtPlayhead();
      } else if (e.key === "Delete" || e.key === "Backspace") {
        e.preventDefault();
        handleDeleteSelected();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") {
        e.preventDefault();
        handleRedo();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [ensureAudioGraph, handleSplitAtPlayhead, handleDeleteSelected, handleUndo, handleRedo]);

  // Mic Recording
  const startMicRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      micRecorderRef.current = rec;
      micChunksRef.current = [];
      let secs = 0;

      rec.ondataavailable = (e) => {
        if (e.data.size > 0) micChunksRef.current.push(e.data);
      };
      rec.onstop = () => {
        stream.getTracks().forEach((tr) => tr.stop());
        const blob = new Blob(micChunksRef.current, { type: "audio/webm" });
        const url = URL.createObjectURL(blob);
        const dur = Math.max(1, secs);
        const track: EditorAudioTrack = {
          id: `voice_${Date.now()}`,
          name: "Mic Voiceover",
          src: url,
          trimStart: 0,
          trimEnd: dur,
          sourceDuration: dur,
          offset: timeRef.current,
          volume: 1,
          muted: false,
          fadeIn: 0,
          fadeOut: 0,
          isVoiceover: true,
        };
        commitProject((p) => ({ ...p, audios: [...p.audios, track] }));
        setSelected({ kind: "audio", id: track.id });
        setIsRecording(false);
        setRecordingSeconds(0);
      };

      rec.start();
      setIsRecording(true);
      micTimerRef.current = window.setInterval(() => {
        secs += 1;
        setRecordingSeconds(secs);
      }, 1000);
    } catch {
      notify("Microphone permission denied or unavailable.");
    }
  };

  const stopMicRecording = () => {
    if (micTimerRef.current) clearInterval(micTimerRef.current);
    if (micRecorderRef.current && isRecording) {
      micRecorderRef.current.stop();
    }
  };

  // Real AI TTS via /api/voice/tts
  const handleGenerateTts = async () => {
    if (!ttsText.trim()) return;
    setGeneratingTts(true);
    try {
      const elKey = getAppState().apiKeys.elevenlabs_api_key?.trim();
      const res = await fetch("/api/voice/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: ttsText.trim(),
          voice: ttsVoice,
          provider: elKey ? "elevenlabs" : "default",
          apiKey: elKey,
        }),
      });

      let audioUrl = "";
      if (res.headers.get("content-type")?.includes("audio/")) {
        const blob = await res.blob();
        audioUrl = URL.createObjectURL(blob);
      } else {
        const json = await res.json();
        if (!res.ok) throw new Error(json?.error || "TTS failed");
        audioUrl = json.audioUrl;
      }

      const dur = await probeMediaDuration(audioUrl, "audio");
      const track: EditorAudioTrack = {
        id: `tts_${Date.now()}`,
        name: elKey ? "ElevenLabs AI Voice" : "AI Sample Voice",
        src: audioUrl,
        trimStart: 0,
        trimEnd: dur,
        sourceDuration: dur,
        offset: currentTime,
        volume: 1,
        muted: false,
        fadeIn: 0,
        fadeOut: 0,
        isVoiceover: true,
      };
      commitProject((p) => ({ ...p, audios: [...p.audios, track] }));
      setSelected({ kind: "audio", id: track.id });
      setTtsText("");
      notify("AI Voiceover added to Audio track!");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Voice generation failed");
    } finally {
      setGeneratingTts(false);
    }
  };

  // Auto-Assembler
  const handleAutoAssemble = async () => {
    const lines = autoTimestamps
      .split("\n")
      .map((l) => l.trim())
      .filter((l) => l.includes("-"));
    if (lines.length === 0) {
      notify("Enter ranges like 00:05 - 00:20");
      return;
    }

    const src =
      autoUrl.trim() ||
      project.assets[0]?.src ||
      "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4";

    const parseSec = (str: string) => {
      const parts = str.split(":").map(Number);
      return parts.length === 2 ? parts[0] * 60 + parts[1] : Number(str) || 0;
    };

    let offset = totalDuration;
    const newClips: EditorClip[] = lines.map((line, i) => {
      const [sStr, eStr] = line.split("-").map((x) => x.trim());
      const start = parseSec(sStr);
      const end = Math.max(start + 1, parseSec(eStr) || start + 10);
      const c: EditorClip = {
        id: `auto_${Date.now()}_${i}`,
        name: `Auto Cut #${i + 1}`,
        src,
        type: "video",
        trimStart: start,
        trimEnd: end,
        sourceDuration: Math.max(end, 60),
        offset,
        volume: 1,
        muted: false,
        speed: 1,
        opacity: 1,
        zoom: 1,
        x: 0,
        y: 0,
        rotation: 0,
        flipH: false,
        motion: autoTransition === "zoom" ? "zoom-in" : "none",
        filter: "cinematic",
        transition: autoTransition,
        transitionDuration: 0.5,
        faceBlur: false,
        blurMode: "mosaic",
        blurBg: project.aspect === "9:16",
      };
      offset += end - start;
      return c;
    });

    commitProject((p) => ({ ...p, clips: [...p.clips, ...newClips] }));
    notify(`Assembled ${newClips.length} clips onto timeline!`);
  };

  // Export with Real Video + Mixed Audio
  const handleExportVideo = async () => {
    if (totalDuration <= 0) {
      notify("Import at least one clip or layer before exporting.");
      return;
    }
    const canvas = canvasRef.current;
    if (!canvas) return;

    if (!deductToken(1, "AI Video Editor Export")) {
      notify("Insufficient tokens! Recharge in Tokens & Wallet.");
      return;
    }

    const { dest } = ensureAudioGraph();
    setIsExporting(true);
    setExportProgress(2);
    setIsPlaying(false);
    timeRef.current = 0;
    setCurrentTime(0);

    // Ensure all clips are attached to audio graph before recording starts
    syncMediaAtTime(0, false, true);
    await new Promise((r) => setTimeout(r, 150));

    const combinedStream = new MediaStream([
      ...canvas.captureStream(30).getVideoTracks(),
      ...dest.stream.getAudioTracks(),
    ]);

    const mimeType =
      [
        "video/mp4;codecs=avc1,mp4a",
        "video/webm;codecs=vp9,opus",
        "video/webm",
      ].find((m) => MediaRecorder.isTypeSupported(m)) || "video/webm";

    const chunks: Blob[] = [];
    const recorder = new MediaRecorder(combinedStream, {
      mimeType,
      videoBitsPerSecond: project.resolution === 1080 ? 8_000_000 : 4_000_000,
    });

    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunks.push(e.data);
    };

    recorder.onstop = () => {
      const cleanMime = mimeType.split(";")[0];
      const ext = cleanMime.includes("mp4") ? "mp4" : "webm";
      const blob = new Blob(chunks, { type: cleanMime });
      const file = new File(
        [blob],
        `${project.title.replace(/[^\w\s-]/g, "").trim() || "AR-Automation-Video"}.${ext}`,
        { type: cleanMime }
      );
      setExportedFile(file);
      setExportedUrl(URL.createObjectURL(blob));
      setIsExporting(false);
      setExportProgress(100);
    };

    recorder.start(300);
    setIsPlaying(true);
    playingRef.current = true;

    const checker = setInterval(() => {
      const t = timeRef.current;
      const pct = Math.min(98, Math.round((t / safeDuration) * 100));
      setExportProgress(pct);
      if (t >= safeDuration - 0.15) {
        clearInterval(checker);
        setIsPlaying(false);
        playingRef.current = false;
        recorder.stop();
      }
    }, 150);
  };

  const handleSaveExportToLibrary = async (): Promise<string | null> => {
    if (!exportedFile || !exportedUrl) return null;
    const mediaId = `editor_${Date.now()}`;
    await saveMediaBlob(mediaId, exportedFile);
    const app = getAppState();
    app.mediaFiles.unshift({
      id: mediaId,
      name: exportedFile.name,
      storage_path: `video-editor/${exportedFile.name}`,
      url: exportedUrl,
      size: exportedFile.size,
      mime_type: exportedFile.type,
      duration: Math.round(totalDuration),
      created_at: new Date().toLocaleDateString(),
    });
    app.profile.storage_used += exportedFile.size;
    saveAppState(app);
    notify("Exported video saved to Media Library!");
    return mediaId;
  };

  const handleNewProject = async () => {
    setIsPlaying(false);
    setCurrentTime(0);
    setSelected(null);
    setUndoStack([]);
    setRedoStack([]);
    await clearEditorProject();
    setProject(INITIAL_PROJECT);
    notify("Started new project");
  };

  // Canvas pointer drag for repositioning selected Text or Sticker
  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;

    const hitText = project.texts.find(
      (t) =>
        currentTime >= t.offset &&
        currentTime <= t.offset + t.duration &&
        Math.abs(t.x - nx) < 0.22 &&
        Math.abs(t.y - ny) < 0.1
    );
    if (hitText) {
      setSelected({ kind: "text", id: hitText.id });
      canvasDragRef.current = {
        kind: "text",
        id: hitText.id,
        startX: e.clientX,
        startY: e.clientY,
        origX: hitText.x,
        origY: hitText.y,
      };
      return;
    }

    const hitSticker = project.stickers.find(
      (s) =>
        currentTime >= s.offset &&
        currentTime <= s.offset + s.duration &&
        Math.abs(s.x - nx) < 0.12 &&
        Math.abs(s.y - ny) < 0.12
    );
    if (hitSticker) {
      setSelected({ kind: "sticker", id: hitSticker.id });
      canvasDragRef.current = {
        kind: "sticker",
        id: hitSticker.id,
        startX: e.clientX,
        startY: e.clientY,
        origX: hitSticker.x,
        origY: hitSticker.y,
      };
    }
  };

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const drag = canvasDragRef.current;
      const canvas = canvasRef.current;
      if (!drag || !canvas) return;
      const rect = canvas.getBoundingClientRect();
      const dx = (e.clientX - drag.startX) / rect.width;
      const dy = (e.clientY - drag.startY) / rect.height;
      const nextX = Math.max(0.05, Math.min(0.95, drag.origX + dx));
      const nextY = Math.max(0.05, Math.min(0.95, drag.origY + dy));
      if (drag.kind === "text") {
        setProject((p) => ({
          ...p,
          texts: p.texts.map((t) => (t.id === drag.id ? { ...t, x: nextX, y: nextY } : t)),
        }));
      } else {
        setProject((p) => ({
          ...p,
          stickers: p.stickers.map((s) => (s.id === drag.id ? { ...s, x: nextX, y: nextY } : s)),
        }));
      }
    };
    const onUp = () => {
      canvasDragRef.current = null;
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
  }, []);

  const hasContent =
    project.clips.length > 0 || project.texts.length > 0 || project.stickers.length > 0;
  const activeClip =
    (selected?.kind === "clip" ? project.clips.find((c) => c.id === selected.id) : null) ||
    project.clips[0];

  return (
    <div className="h-screen w-screen overflow-hidden bg-[#0b0507] text-neutral-100 flex flex-col select-none">
      {/* Hidden file inputs */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept="video/*,image/*"
        className="hidden"
        onChange={(e) => {
          void handleImportFiles(e.target.files);
          e.target.value = "";
        }}
      />
      <input
        ref={audioInputRef}
        type="file"
        accept="audio/*"
        className="hidden"
        onChange={(e) => {
          void handleImportAudioFile(e.target.files);
          e.target.value = "";
        }}
      />

      {/* TOP STUDIO HEADER */}
      <header className="h-12 shrink-0 bg-[#12090d] border-b border-white/10 px-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            href="/app"
            title="Back to Dashboard"
            className="p-1.5 rounded-lg text-neutral-300 hover:text-white hover:bg-white/[0.06] transition"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div className="flex items-center gap-2 shrink-0">
            <Film className="w-4 h-4 text-rose-500" />
            <span className="text-xs font-bold text-white">AI Video Editor</span>
          </div>
          <input
            type="text"
            value={project.title}
            onChange={(e) => setProject((p) => ({ ...p, title: e.target.value }))}
            className="bg-transparent border border-transparent hover:border-white/10 focus:border-rose-500 rounded px-2 py-0.5 text-xs text-neutral-300 focus:text-white focus:outline-none w-36 sm:w-48 truncate"
          />
        </div>

        {toast && (
          <span className="hidden md:inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-500/15 border border-rose-500/30 text-[11px] text-rose-200">
            {toast}
          </span>
        )}

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void handleNewProject()}
            className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs text-neutral-300 hover:text-white hover:bg-white/[0.06] transition"
          >
            <Trash2 className="w-3.5 h-3.5" />
            New project
          </button>

          <button
            type="button"
            disabled={undoStack.length === 0}
            onClick={handleUndo}
            title="Undo (Ctrl+Z)"
            className="p-1.5 rounded-lg text-neutral-300 hover:text-white hover:bg-white/[0.06] disabled:opacity-30 transition"
          >
            <Undo2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            disabled={redoStack.length === 0}
            onClick={handleRedo}
            title="Redo (Ctrl+Y)"
            className="p-1.5 rounded-lg text-neutral-300 hover:text-white hover:bg-white/[0.06] disabled:opacity-30 transition"
          >
            <Redo2 className="w-4 h-4" />
          </button>

          <button
            type="button"
            disabled={isExporting || totalDuration <= 0}
            onClick={() => void handleExportVideo()}
            className="px-3.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold shadow-glow-sm transition flex items-center gap-1.5 disabled:opacity-45"
          >
            {isExporting ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>{exportProgress}%</span>
              </>
            ) : (
              <>
                <Download className="w-3.5 h-3.5" />
                <span>Export</span>
              </>
            )}
          </button>
        </div>
      </header>

      {/* MIDDLE 3-PANE STUDIO */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* 1. Far-Left Vertical Tool Rail */}
        <nav className="w-16 shrink-0 bg-[#12090d] border-r border-white/10 py-2 flex flex-col items-center gap-1 overflow-y-auto">
          {RAIL_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-14 py-2 rounded-lg flex flex-col items-center justify-center gap-1 text-[10px] font-medium transition ${
                  active
                    ? "bg-rose-500/20 text-rose-400 border border-rose-500/30"
                    : "text-neutral-400 hover:text-neutral-200 hover:bg-white/[0.04]"
                }`}
              >
                <Icon className="w-4 h-4" />
                <span className="truncate max-w-[52px]">{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* 2. Left Tool Drawer */}
        <aside className="w-60 xl:w-72 shrink-0 bg-[#140b0e] border-r border-white/10 flex flex-col overflow-y-auto">
          <div className="h-10 px-4 border-b border-white/10 flex items-center justify-between shrink-0">
            <span className="text-xs font-semibold text-white">
              {activeTab === "media"
                ? "Project media"
                : activeTab === "auto"
                  ? "Auto Clip"
                  : activeTab === "audio"
                    ? "Audio & Music"
                    : activeTab === "text"
                      ? "Text & Captions"
                      : activeTab === "voiceover"
                        ? "Voiceover & TTS"
                        : activeTab === "transitions"
                          ? "Transitions"
                          : activeTab === "effects"
                            ? "Video Effects"
                            : "Stickers"}
            </span>
          </div>

          <div className="p-3.5 space-y-3 flex-1 overflow-y-auto">
            {activeTab === "media" && (
              <>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full py-2 px-3 rounded-lg bg-black/40 hover:bg-white/[0.06] border border-white/15 text-xs font-medium text-white flex items-center justify-center gap-2 transition"
                >
                  <Upload className="w-3.5 h-3.5" />
                  Import media
                </button>

                <button
                  type="button"
                  onClick={() => setShowLibraryModal(true)}
                  className="w-full py-2 px-3 rounded-lg hover:bg-white/[0.05] text-xs font-medium text-neutral-300 flex items-center justify-center gap-2 transition"
                >
                  <Library className="w-3.5 h-3.5" />
                  Media Library
                </button>

                {project.assets.length === 0 ? (
                  <div
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      void handleImportFiles(e.dataTransfer.files);
                    }}
                    onClick={() => fileInputRef.current?.click()}
                    className="mt-2 h-44 rounded-xl border border-dashed border-white/15 hover:border-rose-500/40 bg-black/20 flex flex-col items-center justify-center gap-2 text-neutral-500 cursor-pointer transition"
                  >
                    <Upload className="w-5 h-5" />
                    <span className="text-xs">No media yet</span>
                  </div>
                ) : (
                  <div className="space-y-2 pt-1">
                    {project.assets.map((asset) => (
                      <div
                        key={asset.id}
                        className="p-2.5 rounded-lg bg-black/40 border border-white/10 flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="font-medium text-white truncate">{asset.name}</p>
                          <p className="text-[10px] text-neutral-400">
                            {asset.type} · {asset.duration}s
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => appendClipFromAsset(asset)}
                          title="Add to timeline"
                          className="p-1.5 rounded-md bg-rose-500/20 hover:bg-rose-500 text-rose-300 hover:text-white transition shrink-0"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}

            {activeTab === "auto" && (
              <div className="space-y-3 text-xs">
                <p className="text-[11px] text-neutral-400 leading-relaxed">
                  Auto-cut timestamp ranges onto your timeline or open full AI story detection.
                </p>
                <Link
                  href="/app/ai-clipper"
                  className="w-full py-2 px-3 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-300 font-semibold flex items-center justify-center gap-1.5"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Open AI Clipper (Gemini)
                </Link>
                <input
                  type="text"
                  value={autoUrl}
                  onChange={(e) => setAutoUrl(e.target.value)}
                  placeholder="Optional MP4 URL"
                  className="w-full p-2 rounded-lg bg-black/40 border border-white/10 text-xs text-white"
                />
                <textarea
                  rows={4}
                  value={autoTimestamps}
                  onChange={(e) => setAutoTimestamps(e.target.value)}
                  className="w-full p-2 rounded-lg bg-black/40 border border-white/10 text-xs font-mono text-white"
                />
                <div className="flex gap-1.5">
                  {(["fade", "zoom"] as const).map((tr) => (
                    <button
                      key={tr}
                      type="button"
                      onClick={() => setAutoTransition(tr)}
                      className={`flex-1 py-1.5 rounded-lg border text-[11px] ${
                        autoTransition === tr
                          ? "bg-rose-500 border-rose-500 text-white"
                          : "bg-black/30 border-white/10 text-neutral-300"
                      }`}
                    >
                      {tr === "fade" ? "Crossfade" : "Zoom Pop"}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => void handleAutoAssemble()}
                  className="w-full py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-semibold"
                >
                  Assemble Clips
                </button>
              </div>
            )}

            {activeTab === "audio" && (
              <div className="space-y-3 text-xs">
                <button
                  type="button"
                  onClick={() => audioInputRef.current?.click()}
                  className="w-full py-2 px-3 rounded-lg bg-black/40 hover:bg-white/[0.06] border border-white/15 font-medium text-white flex items-center justify-center gap-2"
                >
                  <Upload className="w-3.5 h-3.5" />
                  Import MP3 / Audio
                </button>
                <div className="space-y-1.5 pt-1">
                  {project.audios.map((a) => (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() => setSelected({ kind: "audio", id: a.id })}
                      className="w-full p-2 rounded-lg bg-black/40 border border-white/10 text-left flex items-center justify-between"
                    >
                      <span className="truncate text-white">{a.name}</span>
                      <span className="text-[10px] font-mono text-teal-400">
                        {audioDuration(a).toFixed(1)}s
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {activeTab === "text" && (
              <div className="space-y-2 text-xs">
                <button
                  type="button"
                  onClick={() => handleAddTextPreset("WAIT FOR THE END!", "hormozi")}
                  className="w-full py-2 px-3 rounded-lg bg-amber-500/20 border border-amber-500/40 text-amber-300 font-bold text-left"
                >
                  + Hormozi Yellow Caption
                </button>
                <button
                  type="button"
                  onClick={() => handleAddTextPreset("NEON HOOK TITLE", "neon")}
                  className="w-full py-2 px-3 rounded-lg bg-rose-500/15 border border-rose-500/30 text-rose-300 font-semibold text-left"
                >
                  + Neon Glow Text
                </button>
                <button
                  type="button"
                  onClick={() => handleAddTextPreset("Bold Outline Title", "outline")}
                  className="w-full py-2 px-3 rounded-lg bg-black/40 border border-white/10 text-white font-semibold text-left"
                >
                  + Bold Outline Text
                </button>
                <button
                  type="button"
                  onClick={() => handleAddTextPreset("Label Subtitle", "box")}
                  className="w-full py-2 px-3 rounded-lg bg-black/40 border border-white/10 text-neutral-200 font-medium text-left"
                >
                  + Boxed Subtitle
                </button>
              </div>
            )}

            {activeTab === "voiceover" && (
              <div className="space-y-3 text-xs">
                <div className="p-3 rounded-xl bg-black/30 border border-white/10 space-y-2 text-center">
                  <p className="font-semibold text-white">
                    {isRecording ? `Recording (${recordingSeconds}s)` : "Record Microphone"}
                  </p>
                  {isRecording ? (
                    <button
                      type="button"
                      onClick={stopMicRecording}
                      className="w-full py-2 rounded-lg bg-red-600 text-white font-semibold"
                    >
                      Stop &amp; Add Track
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void startMicRecording()}
                      className="w-full py-2 rounded-lg bg-white/[0.06] hover:bg-white/[0.1] border border-white/10 text-white flex items-center justify-center gap-1.5"
                    >
                      <Mic className="w-3.5 h-3.5 text-rose-400" /> Start Recording
                    </button>
                  )}
                </div>

                <div className="p-3 rounded-xl bg-black/30 border border-white/10 space-y-2">
                  <span className="font-semibold text-white block">AI Text-to-Speech</span>
                  <textarea
                    rows={3}
                    value={ttsText}
                    onChange={(e) => setTtsText(e.target.value)}
                    placeholder="Type script for AI voiceover..."
                    className="w-full p-2 rounded-lg bg-black/50 border border-white/10 text-xs text-white"
                  />
                  <select
                    value={ttsVoice}
                    onChange={(e) => setTtsVoice(e.target.value)}
                    className="w-full p-2 rounded-lg bg-[#160b10] border border-white/10 text-xs text-white"
                  >
                    <option value="21m00Tcm4TlvDq8ikWAM">Rachel / Sarah (Studio)</option>
                    <option value="EXAVITQu4vr4xnSDxMaL">Bella / Warm</option>
                    <option value="ErXwobaYiN019PkySvjV">Antoni / Storyteller</option>
                  </select>
                  <button
                    type="button"
                    disabled={generatingTts || !ttsText.trim()}
                    onClick={() => void handleGenerateTts()}
                    className="w-full py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-semibold disabled:opacity-45"
                  >
                    {generatingTts ? "Generating..." : "Generate Voiceover"}
                  </button>
                </div>
              </div>
            )}

            {activeTab === "transitions" && (
              <div className="space-y-2 text-xs">
                {!activeClip && (
                  <p className="text-[11px] text-neutral-400">Import and select a clip first.</p>
                )}
                {(
                  [
                    { id: "none", label: "None (Hard Cut)" },
                    { id: "fade", label: "Crossfade Dissolve" },
                    { id: "slide-left", label: "Slide In Left" },
                    { id: "zoom", label: "Zoom Pop In" },
                  ] as const
                ).map((tr) => (
                  <button
                    key={tr.id}
                    type="button"
                    disabled={!activeClip}
                    onClick={() =>
                      activeClip &&
                      commitProject((p) => ({
                        ...p,
                        clips: p.clips.map((c) =>
                          c.id === activeClip.id ? { ...c, transition: tr.id } : c
                        ),
                      }))
                    }
                    className={`w-full py-2 px-3 rounded-lg border text-left transition disabled:opacity-40 ${
                      activeClip?.transition === tr.id
                        ? "bg-rose-500/20 border-rose-500 text-rose-300"
                        : "bg-black/30 border-white/10 text-neutral-300"
                    }`}
                  >
                    {tr.label}
                  </button>
                ))}
              </div>
            )}

            {activeTab === "effects" && (
              <div className="space-y-3 text-xs">
                {!activeClip && (
                  <p className="text-[11px] text-neutral-400">Select a clip on timeline first.</p>
                )}
                <div className="space-y-1.5">
                  <span className="text-[11px] text-neutral-400">Color Filters</span>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(
                      [
                        "none",
                        "cinematic",
                        "warm",
                        "cool",
                        "vivid",
                        "noir",
                        "hdr",
                      ] as FilterPreset[]
                    ).map((fl) => (
                      <button
                        key={fl}
                        type="button"
                        disabled={!activeClip}
                        onClick={() =>
                          activeClip &&
                          commitProject((p) => ({
                            ...p,
                            clips: p.clips.map((c) =>
                              c.id === activeClip.id ? { ...c, filter: fl } : c
                            ),
                          }))
                        }
                        className={`py-1.5 px-2 rounded-lg border capitalize text-[11px] disabled:opacity-40 ${
                          activeClip?.filter === fl
                            ? "bg-rose-500 border-rose-500 text-white"
                            : "bg-black/30 border-white/10 text-neutral-300"
                        }`}
                      >
                        {fl}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <span className="text-[11px] text-neutral-400">Camera Motion</span>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(
                      [
                        "none",
                        "zoom-in",
                        "zoom-out",
                        "pan-left",
                        "pan-right",
                        "shake",
                      ] as MotionType[]
                    ).map((m) => (
                      <button
                        key={m}
                        type="button"
                        disabled={!activeClip}
                        onClick={() =>
                          activeClip &&
                          commitProject((p) => ({
                            ...p,
                            clips: p.clips.map((c) =>
                              c.id === activeClip.id ? { ...c, motion: m } : c
                            ),
                          }))
                        }
                        className={`py-1.5 px-2 rounded-lg border capitalize text-[11px] disabled:opacity-40 ${
                          activeClip?.motion === m
                            ? "bg-rose-500 border-rose-500 text-white"
                            : "bg-black/30 border-white/10 text-neutral-300"
                        }`}
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                </div>

                {activeClip && (
                  <button
                    type="button"
                    onClick={() =>
                      commitProject((p) => ({
                        ...p,
                        clips: p.clips.map((c) =>
                          c.id === activeClip.id ? { ...c, faceBlur: !c.faceBlur } : c
                        ),
                      }))
                    }
                    className={`w-full py-2 px-3 rounded-lg border flex items-center justify-center gap-2 ${
                      activeClip.faceBlur
                        ? "bg-rose-500/20 border-rose-500 text-rose-300"
                        : "bg-black/30 border-white/10 text-neutral-300"
                    }`}
                  >
                    <Shield className="w-3.5 h-3.5" />
                    {activeClip.faceBlur ? "AI Face Blur: ON" : "AI Face Blur: OFF"}
                  </button>
                )}
              </div>
            )}

            {activeTab === "stickers" && (
              <div className="grid grid-cols-3 gap-2">
                {STICKER_PRESETS.map((st) => (
                  <button
                    key={st.label}
                    type="button"
                    onClick={() => handleAddSticker(st.emoji, st.label)}
                    className="p-2.5 rounded-lg bg-black/40 hover:bg-white/[0.08] border border-white/10 flex flex-col items-center gap-1 transition"
                  >
                    <span className="text-xl">{st.emoji}</span>
                    <span className="text-[10px] text-neutral-400 truncate max-w-full">
                      {st.label}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </aside>

        {/* 3. Center Canvas Preview Stage */}
        <main className="flex-1 bg-[#0b0507] flex flex-col min-w-0 relative">
          {/* Canvas Top Bar */}
          <div className="h-10 px-4 flex items-center justify-between shrink-0">
            <select
              value={project.aspect}
              onChange={(e) =>
                setProject((p) => ({ ...p, aspect: e.target.value as AspectPreset }))
              }
              className="bg-[#140b0e] border border-white/10 rounded-md px-2.5 py-1 text-xs text-white focus:outline-none focus:border-rose-500"
            >
              <option value="original">original</option>
              <option value="9:16">9:16</option>
              <option value="16:9">16:9</option>
              <option value="1:1">1:1</option>
              <option value="4:5">4:5</option>
            </select>

            <div className="flex items-center gap-2 text-xs text-neutral-400">
              <span>{canvasZoom}%</span>
              <button
                type="button"
                onClick={() => setCanvasZoom((z) => Math.max(50, z - 10))}
                className="p-1 hover:text-white"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setCanvasZoom((z) => Math.min(150, z + 10))}
                className="p-1 hover:text-white"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setCanvasZoom(100)}
                title="Reset Zoom"
                className="p-1 hover:text-white"
              >
                <Maximize2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Center Viewport */}
          <div className="flex-1 flex items-center justify-center p-4 min-h-0 overflow-hidden">
            {!hasContent ? (
              <div className="flex flex-col items-center justify-center gap-3 text-center">
                <Film className="w-10 h-10 text-neutral-600" />
                <p className="text-sm font-medium text-neutral-400">AI Video Editor</p>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-4 py-2 rounded-lg bg-[#1a1014] hover:bg-white/[0.08] border border-white/15 text-xs font-medium text-neutral-200 flex items-center gap-1.5 transition"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Import media
                </button>
                <canvas ref={canvasRef} className="hidden" />
              </div>
            ) : (
              <div
                style={{ transform: `scale(${canvasZoom / 100})` }}
                className="h-full max-h-full flex items-center justify-center transition-transform"
              >
                <canvas
                  ref={canvasRef}
                  onPointerDown={handleCanvasPointerDown}
                  className="max-h-full max-w-full rounded-lg bg-black border border-white/10 shadow-2xl cursor-crosshair object-contain"
                />
              </div>
            )}
          </div>

          {/* Transport Controls Bar */}
          <div className="h-11 shrink-0 flex items-center justify-center gap-3 pb-1 text-xs">
            <button
              type="button"
              onClick={() => {
                const prev = [...project.clips]
                  .reverse()
                  .find((c) => c.offset < currentTime - 0.1);
                setCurrentTime(prev ? prev.offset : 0);
              }}
              className="p-1.5 text-neutral-400 hover:text-white transition"
              title="Previous clip"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setCurrentTime((t) => Math.max(0, t - 5))}
              className="p-1.5 text-neutral-400 hover:text-white transition"
              title="Back 5s"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                ensureAudioGraph();
                setIsPlaying((p) => !p);
              }}
              className="p-2 rounded-full bg-white/[0.07] hover:bg-rose-600 text-white transition"
              title="Play / Pause (Space)"
            >
              {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
            </button>
            <button
              type="button"
              onClick={() => setCurrentTime((t) => Math.min(safeDuration, t + 5))}
              className="p-1.5 text-neutral-400 hover:text-white transition"
              title="Forward 5s"
            >
              <RotateCw className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                const next = project.clips.find((c) => c.offset > currentTime + 0.1);
                if (next) setCurrentTime(next.offset);
              }}
              className="p-1.5 text-neutral-400 hover:text-white transition"
              title="Next clip"
            >
              <ChevronRight className="w-4 h-4" />
            </button>

            <span className="font-mono text-[11px] ml-2">
              <span className="text-rose-400 font-semibold">{formatTimecodeMs(currentTime)}</span>
              <span className="text-neutral-500"> / {formatTimecodeMs(totalDuration)}</span>
            </span>
          </div>
        </main>

        {/* 4. Right Inspector */}
        <EditorInspector
          project={project}
          totalDuration={totalDuration}
          selected={selected}
          onClearSelection={() => setSelected(null)}
          onUpdateProject={(patch) => setProject((p) => ({ ...p, ...patch }))}
          onUpdateClip={(id, patch) =>
            setProject((p) => ({
              ...p,
              clips: p.clips.map((c) => (c.id === id ? { ...c, ...patch } : c)),
            }))
          }
          onUpdateAudio={(id, patch) =>
            setProject((p) => ({
              ...p,
              audios: p.audios.map((a) => (a.id === id ? { ...a, ...patch } : a)),
            }))
          }
          onUpdateText={(id, patch) =>
            setProject((p) => ({
              ...p,
              texts: p.texts.map((t) => (t.id === id ? { ...t, ...patch } : t)),
            }))
          }
          onUpdateSticker={(id, patch) =>
            setProject((p) => ({
              ...p,
              stickers: p.stickers.map((s) => (s.id === id ? { ...s, ...patch } : s)),
            }))
          }
          onDeleteSelected={handleDeleteSelected}
          onSplitAtPlayhead={handleSplitAtPlayhead}
        />
      </div>

      {/* BOTTOM MULTI-TRACK TIMELINE */}
      <EditorTimeline
        project={project}
        currentTime={currentTime}
        totalDuration={totalDuration}
        selected={selected}
        snapEnabled={snapEnabled}
        loopEnabled={loopEnabled}
        onToggleSnap={() => setSnapEnabled((s) => !s)}
        onToggleLoop={() => setLoopEnabled((l) => !l)}
        onSeek={(t) => {
          timeRef.current = t;
          setCurrentTime(t);
        }}
        onSelect={setSelected}
        onSplitAtPlayhead={handleSplitAtPlayhead}
        onDeleteSelected={handleDeleteSelected}
        onDuplicateSelected={handleDuplicateSelected}
        onNudgeSelected={handleNudgeSelected}
        onUpdateClip={(id, patch) =>
          setProject((p) => ({
            ...p,
            clips: p.clips.map((c) => (c.id === id ? { ...c, ...patch } : c)),
          }))
        }
        onUpdateAudio={(id, patch) =>
          setProject((p) => ({
            ...p,
            audios: p.audios.map((a) => (a.id === id ? { ...a, ...patch } : a)),
          }))
        }
        onUpdateText={(id, patch) =>
          setProject((p) => ({
            ...p,
            texts: p.texts.map((t) => (t.id === id ? { ...t, ...patch } : t)),
          }))
        }
        onUpdateSticker={(id, patch) =>
          setProject((p) => ({
            ...p,
            stickers: p.stickers.map((s) => (s.id === id ? { ...s, ...patch } : s)),
          }))
        }
      />

      {/* Floating Support Icons */}
      <div className="fixed bottom-4 right-4 z-30 flex flex-col gap-2">
        <a
          href={platformCfg.supportFacebookUrl}
          target="_blank"
          rel="noreferrer"
          aria-label="Facebook Support"
          className="w-10 h-10 rounded-full bg-[#1877f2] hover:bg-[#166fe5] text-white flex items-center justify-center shadow-lg transition transform hover:scale-105"
        >
          <FacebookIcon className="w-5 h-5 fill-white" />
        </a>
        <a
          href={`https://wa.me/${platformCfg.supportWhatsApp}`}
          target="_blank"
          rel="noreferrer"
          aria-label="WhatsApp Support"
          className="w-10 h-10 rounded-full bg-[#25d366] hover:bg-[#20ba5a] text-white flex items-center justify-center shadow-lg transition transform hover:scale-105"
        >
          <MessageCircle className="w-5 h-5 fill-white" />
        </a>
      </div>

      {/* Media Library Picker Modal */}
      {showLibraryModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg p-5 rounded-2xl bg-[#140b0e] border border-white/10 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <Library className="w-4 h-4 text-rose-400" />
                Import from Media Library
              </h3>
              <button
                type="button"
                onClick={() => setShowLibraryModal(false)}
                className="text-neutral-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {libraryItems.length === 0 ? (
              <p className="text-xs text-neutral-400 py-6 text-center">
                No files in Media Library yet. Upload videos/images in Media Library or click Import media.
              </p>
            ) : (
              <div className="space-y-2 max-h-72 overflow-y-auto">
                {libraryItems.map((item) => (
                  <div
                    key={item.id}
                    className="p-3 rounded-xl bg-black/40 border border-white/10 flex items-center justify-between text-xs"
                  >
                    <span className="text-white truncate pr-2">{item.name}</span>
                    <button
                      type="button"
                      onClick={async () => {
                        const isImg = item.mime_type?.startsWith("image/");
                        const dur =
                          item.duration ||
                          (isImg ? 5 : await probeMediaDuration(item.url, "video"));
                        const asset: EditorMediaAsset = {
                          id: item.id,
                          name: item.name,
                          src: item.url,
                          type: isImg ? "image" : "video",
                          duration: dur,
                        };
                        commitProject((p) => ({ ...p, assets: [asset, ...p.assets] }));
                        appendClipFromAsset(asset);
                        setShowLibraryModal(false);
                      }}
                      className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-semibold shrink-0"
                    >
                      Add
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Export Success Modal */}
      {exportedUrl && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="w-full max-w-md p-6 rounded-2xl bg-[#150f14] border border-rose-500/30 text-center space-y-4 shadow-2xl">
            <div className="w-12 h-12 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <h3 className="text-base font-bold text-white">Video Rendered Successfully!</h3>
            <p className="text-xs text-neutral-400">
              Processed with mixed audio &amp; canvas compositing ({project.resolution}p). 1 token used.
            </p>
            <div className="aspect-video bg-black rounded-xl overflow-hidden border border-white/10">
              <video src={exportedUrl} controls autoPlay className="w-full h-full object-contain" />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <a
                href={exportedUrl}
                download={exportedFile?.name || "AR-Automation-Video.mp4"}
                className="flex-1 py-2.5 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs text-center"
              >
                Download
              </a>
              <button
                type="button"
                onClick={() => void handleSaveExportToLibrary()}
                className="py-2.5 px-3 rounded-xl bg-white/[0.08] hover:bg-white/[0.14] text-white text-xs font-semibold flex items-center gap-1.5"
              >
                <FolderPlus className="w-3.5 h-3.5" /> Save to Library
              </button>
              <button
                type="button"
                onClick={() => setExportedUrl(null)}
                className="py-2.5 px-3 rounded-xl bg-white/[0.05] text-neutral-300 text-xs"
              >
                Close
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={async () => {
                  const id = await handleSaveExportToLibrary();
                  if (id) router.push(`/app/queue?mediaId=${encodeURIComponent(id)}`);
                }}
                className="py-2 px-3 rounded-xl bg-[#1877f2]/20 hover:bg-[#1877f2]/30 border border-[#1877f2]/40 text-blue-300 text-xs font-semibold transition"
              >
                Post to Facebook
              </button>
              <button
                type="button"
                onClick={async () => {
                  const id = await handleSaveExportToLibrary();
                  if (id) router.push(`/app/youtube?mediaId=${encodeURIComponent(id)}`);
                }}
                className="py-2 px-3 rounded-xl bg-red-600/20 hover:bg-red-600/30 border border-red-500/40 text-rose-300 text-xs font-semibold transition"
              >
                Upload to YouTube
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
