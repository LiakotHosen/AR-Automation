"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { GeminiKeysPanel } from "@/components/ai/GeminiKeysPanel";
import { TimelineRangeScrubber } from "@/components/ai/TimelineRangeScrubber";
import {
  getAppState,
  saveAppState,
  deductToken,
} from "@/lib/store";
import { saveMediaBlob } from "@/lib/mediaBlobDb";
import {
  buildVoiceFxChain,
  ClipperFormatId,
  FORMAT_OPTIONS,
  VIDEO_EFFECTS,
  VideoLookId,
  VOICE_PRESETS,
  VoiceSettings,
} from "@/lib/voicefx";
import {
  clearClipperDb,
  loadClipperBlob,
  loadClipperDraft,
  saveClipperBlob,
  saveClipperDraft,
} from "@/lib/clipperDb";
import {
  buildEvenSegments,
  buildManualClips,
  ClipFxEntry,
  formatDuration,
  getActiveCaptionText,
  isYoutubeUrl,
  ManualRangeDraft,
  mergeClipLists,
  normalizeClipWindows,
  normalizeYoutubeUrl,
  ViralClip,
} from "@/lib/clipperHelpers";
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Flame,
  FolderInput,
  HardDrive,
  Library,
  Link2,
  Loader2,
  Pause,
  Play,
  Plus,
  Scissors,
  Sparkles,
  Trash2,
  Upload,
  WandSparkles,
  X,
  CheckCircle2,
  AlertCircle,
  Info,
} from "lucide-react";

const SAMPLE_DEMO_VIDEO =
  "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4";

export default function AiClipperPage() {
  const [sourceTab, setSourceTab] = useState<"link" | "upload" | "library">("link");
  const [linkInput, setLinkInput] = useState("");
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [selectedLibraryId, setSelectedLibraryId] = useState("");
  const [libraryVideos, setLibraryVideos] = useState<
    Array<{ id: string; name: string; url: string }>
  >([]);

  const [clipMode, setClipMode] = useState<"ai" | "manual">("ai");
  const [manualRanges, setManualRanges] = useState<ManualRangeDraft[]>([
    { id: "mr_1", startText: "00:00", endText: "01:00", title: "" },
  ]);
  const [clipLength, setClipLength] = useState<number>(60); // 30, 60, 90, 0(Auto)
  const [clipCount, setClipCount] = useState<number>(5); // 3, 5, 8, 10, 15
  const [videoDuration, setVideoDuration] = useState<number>(0);
  const [scrubberStart, setScrubberStart] = useState<number>(0);
  const [scrubberEnd, setScrubberEnd] = useState<number>(60);
  const [format, setFormat] = useState<ClipperFormatId>("blur");
  const [captionsEnabled, setCaptionsEnabled] = useState<boolean>(true);
  const [videoLook, setVideoLook] = useState<VideoLookId>("cinematic");
  const [voice, setVoice] = useState<VoiceSettings>({
    preset: "none",
    pitch: 0,
    tone: 0,
    anc: false,
  });

  const [videoSrc, setVideoSrc] = useState<string>("");
  const [sourceLink, setSourceLink] = useState<string>("");
  const [srcKind, setSrcKind] = useState<"link" | "upload" | "library">("link");
  const [videoTitle, setVideoTitle] = useState<string>("Video");
  const [clips, setClips] = useState<ViralClip[]>([]);
  const [selectedIdx, setSelectedIdx] = useState<number>(0);
  const [clipFx, setClipFx] = useState<Record<number, ClipFxEntry>>({});
  const [playTime, setPlayTime] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);

  const [statusLabel, setStatusLabel] = useState<string>("");
  const [downloadProgress, setDownloadProgress] = useState<{
    step: string;
    pct: number | null;
  } | null>(null);
  const [exportProgress, setExportProgress] = useState<number | null>(null);
  const [toast, setToast] = useState<{
    type: "success" | "error" | "info";
    text: string;
  } | null>(null);

  const hydratedRef = useRef(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const localPickerRef = useRef<HTMLInputElement | null>(null);
  interface AudioPipelineState {
    ac: AudioContext;
    src: MediaElementAudioSourceNode;
    dest: MediaStreamAudioDestinationNode;
    out?: AudioNode;
    stop?: () => void;
  }
  const audioPipeRef = useRef<AudioPipelineState | null>(null);

  const liveStateRef = useRef<{
    clip: ViralClip | null;
    look: VideoLookId;
    format: ClipperFormatId;
    captions: boolean;
    exporting: boolean;
  }>({
    clip: null,
    look: "cinematic",
    format: "blur",
    captions: true,
    exporting: false,
  });

  useEffect(() => {
    liveStateRef.current.clip = clips[selectedIdx] ?? null;
    liveStateRef.current.look = videoLook;
    liveStateRef.current.format = format;
    liveStateRef.current.captions = captionsEnabled;
  }, [clips, selectedIdx, videoLook, format, captionsEnabled]);

  const notify = (type: "success" | "error" | "info", text: string) => {
    setToast({ type, text });
  };

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(t);
  }, [toast]);

  // Sync Media Library video items
  useEffect(() => {
    const refreshLibrary = () => {
      const s = getAppState();
      setLibraryVideos(
        s.mediaFiles
          .filter((m) => m.url && (!m.mime_type || m.mime_type.startsWith("video/")))
          .map((m) => ({ id: m.id, name: m.name, url: m.url }))
      );
    };
    refreshLibrary();
    window.addEventListener("app_state_updated", refreshLibrary);
    return () => window.removeEventListener("app_state_updated", refreshLibrary);
  }, []);

  // Restore saved draft & blob from IndexedDB on mount
  useEffect(() => {
    (async () => {
      const draft = await loadClipperDraft();
      if (draft?.clips?.length) {
        let restoredSrc = draft.src || "";
        if (restoredSrc && !restoredSrc.startsWith("blob:") && draft.savedAt < Date.now() - 6_000_000) {
          restoredSrc = "";
        }
        if (draft.srcKind === "upload" || draft.hasBlob) {
          const blob = await loadClipperBlob();
          restoredSrc = blob ? URL.createObjectURL(blob) : "";
        }

        if (restoredSrc || draft.sourceLink) {
          setSourceLink(draft.sourceLink || "");
          setVideoSrc(restoredSrc);
          setClips(draft.clips);
          setClipFx(draft.fx || {});
          setSelectedIdx(draft.sel || 0);
          setVideoTitle(draft.title || "Video");
          setSrcKind(draft.srcKind || "link");
          if (draft.format) setFormat(draft.format);
          if (typeof draft.captions === "boolean") setCaptionsEnabled(draft.captions);
          if (draft.look) setVideoLook(draft.look);
          if (draft.voice) setVoice(draft.voice);
          if (draft.link) setLinkInput(draft.link);

          setTimeout(() => {
            const vid = videoRef.current;
            const first = draft.clips[draft.sel || 0];
            if (vid && first && restoredSrc) {
              vid.currentTime = first.start;
            }
          }, 300);
        }
      }
      hydratedRef.current = true;
    })();
  }, []);

  // Auto-save draft to IndexedDB
  useEffect(() => {
    if (!hydratedRef.current || clips.length === 0) return;
    const timer = setTimeout(() => {
      void saveClipperDraft({
        savedAt: Date.now(),
        hasBlob: videoSrc.startsWith("blob:"),
        src: videoSrc.startsWith("blob:") ? "" : videoSrc,
        sourceLink,
        srcKind,
        clips,
        fx: clipFx,
        sel: selectedIdx,
        title: videoTitle,
        format,
        captions: captionsEnabled,
        look: videoLook,
        voice,
        link: linkInput,
      });
    }, 500);
    return () => clearTimeout(timer);
  }, [
    clips,
    clipFx,
    selectedIdx,
    videoTitle,
    format,
    captionsEnabled,
    videoLook,
    voice,
    videoSrc,
    srcKind,
    linkInput,
    sourceLink,
  ]);

  // Track playback currentTime
  useEffect(() => {
    const id = setInterval(() => {
      const vid = videoRef.current;
      if (vid) setPlayTime(vid.currentTime);
    }, 250);
    return () => clearInterval(id);
  }, []);

  // Re-wire Web Audio VoiceFX chain whenever voice parameters change
  useEffect(() => {
    const pipe = audioPipeRef.current;
    if (!pipe) return;
    pipe.stop?.();
    try {
      pipe.src.disconnect();
      pipe.out?.disconnect();
    } catch {
      // Ignore disconnect errors
    }
    const chain = buildVoiceFxChain(pipe.ac, pipe.src, voice);
    pipe.out = chain.output;
    pipe.stop = chain.stop;
    chain.output.connect(pipe.dest);
    if (!liveStateRef.current.exporting) {
      chain.output.connect(pipe.ac.destination);
    }
  }, [voice]);

  const ensureAudioPipeline = () => {
    const vid = videoRef.current;
    if (!vid) return;
    if (audioPipeRef.current) {
      void audioPipeRef.current.ac.resume();
      return;
    }
    const ac = new (window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    const src = ac.createMediaElementSource(vid);
    const dest = ac.createMediaStreamDestination();
    const pipe: AudioPipelineState = { ac, src, dest };
    const chain = buildVoiceFxChain(ac, src, voice);
    pipe.out = chain.output;
    pipe.stop = chain.stop;
    chain.output.connect(dest);
    chain.output.connect(ac.destination);
    audioPipeRef.current = pipe;
  };

  // Core 60fps HTML5 Canvas Preview & Hormozi Caption Loop
  useEffect(() => {
    let rafId = 0;

    const drawLoop = () => {
      rafId = requestAnimationFrame(drawLoop);
      const vid = videoRef.current;
      const canvas = canvasRef.current;
      if (!vid || !canvas || vid.readyState < 2) return;

      const { clip, look, format: fmt, captions } = liveStateRef.current;
      const vw = vid.videoWidth || 1280;
      const vh = vid.videoHeight || 720;

      const [cw, ch] =
        fmt === "original"
          ? [Math.min(1280, vw), Math.round((Math.min(1280, vw) * vh) / vw)]
          : fmt === "square"
            ? [1080, 1080]
            : [720, 1280];

      if (canvas.width !== cw || canvas.height !== ch) {
        canvas.width = cw;
        canvas.height = ch;
      }

      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const cssFilter = VIDEO_EFFECTS.find((e) => e.id === look)?.filter ?? "none";

      ctx.filter = "none";
      ctx.fillStyle = "#000000";
      ctx.fillRect(0, 0, cw, ch);

      const coverScale = Math.max(cw / vw, ch / vh);
      const containScale = Math.min(cw / vw, ch / vh);

      if (fmt === "blur") {
        ctx.filter = `blur(24px) brightness(0.6) ${cssFilter === "none" ? "" : cssFilter}`;
        ctx.drawImage(
          vid,
          (cw - vw * coverScale) / 2,
          (ch - vh * coverScale) / 2,
          vw * coverScale,
          vh * coverScale
        );
      }

      ctx.filter = cssFilter;
      const fgScale = fmt === "fill" || fmt === "square" ? coverScale : containScale;
      ctx.drawImage(
        vid,
        (cw - vw * fgScale) / 2,
        (ch - vh * fgScale) / 2,
        vw * fgScale,
        vh * fgScale
      );
      ctx.filter = "none";

      // Hormozi Yellow Captions
      if (clip && captions) {
        const capText = getActiveCaptionText(clip, vid.currentTime);
        if (capText) {
          const fontSize = Math.round(cw * 0.075);
          ctx.font = `900 ${fontSize}px "Space Grotesk", Impact, sans-serif`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.lineJoin = "round";
          ctx.lineWidth = fontSize * 0.22;
          ctx.strokeStyle = "#000000";
          ctx.fillStyle = "#FFE600";

          const words = capText.split(" ");
          const lines: string[] = [];
          let current = "";
          for (const w of words) {
            const candidate = current ? `${current} ${w}` : w;
            if (ctx.measureText(candidate).width > cw * 0.82 && current) {
              lines.push(current);
              current = w;
            } else {
              current = candidate;
            }
          }
          if (current) lines.push(current);

          lines.forEach((line, idx) => {
            const yPos = ch * 0.7 + (idx - (lines.length - 1) / 2) * fontSize * 1.15;
            ctx.strokeText(line, cw / 2, yPos);
            ctx.fillText(line, cw / 2, yPos);
          });
        }
      }

      if (
        clip &&
        !vid.paused &&
        vid.currentTime >= clip.end &&
        vid.currentTime <= clip.end + 0.6 &&
        !liveStateRef.current.exporting
      ) {
        vid.currentTime = clip.start;
      }
    };

    rafId = requestAnimationFrame(drawLoop);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const applyLook = (nextLook: VideoLookId) => {
    setVideoLook(nextLook);
    if (clips.length > 0) {
      setClipFx((prev) => ({
        ...prev,
        [selectedIdx]: { ...(prev[selectedIdx] ?? { voice }), look: nextLook },
      }));
    }
  };

  const applyVoice = (nextVoice: VoiceSettings) => {
    setVoice(nextVoice);
    if (clips.length > 0) {
      setClipFx((prev) => ({
        ...prev,
        [selectedIdx]: { ...(prev[selectedIdx] ?? { look: videoLook }), voice: nextVoice },
      }));
    }
  };

  const waitForMetadata = (vid: HTMLVideoElement) =>
    new Promise<void>((resolve, reject) => {
      if (vid.readyState >= 1 && Number.isFinite(vid.duration) && vid.duration > 0) {
        resolve();
        return;
      }
      const cleanup = () => {
        clearTimeout(timer);
        vid.removeEventListener("loadedmetadata", onMeta);
        vid.removeEventListener("error", onErr);
      };
      const onMeta = () => {
        cleanup();
        if (!Number.isFinite(vid.duration) || vid.duration <= 0) {
          reject(new Error("Video duration could not be determined."));
        } else {
          resolve();
        }
      };
      const onErr = () => {
        cleanup();
        reject(new Error("Video could not load. Upload an MP4/WebM file or try another video."));
      };
      const timer = setTimeout(onErr, 45_000);
      vid.addEventListener("loadedmetadata", onMeta);
      vid.addEventListener("error", onErr);
    });

  const seekVideo = (vid: HTMLVideoElement, timeSec: number) =>
    new Promise<void>((resolve) => {
      vid.currentTime = timeSec;
      const done = () => {
        vid.removeEventListener("seeked", done);
        resolve();
      };
      vid.addEventListener("seeked", done);
      setTimeout(done, 2500);
    });

  const sampleVideoFrames = async (vid: HTMLVideoElement) => {
    const total = Math.min(20, Math.max(6, Math.floor(vid.duration / 15)));
    const scratch = document.createElement("canvas");
    scratch.width = 320;
    scratch.height = Math.round((320 * (vid.videoHeight || 720)) / Math.max(1, vid.videoWidth || 1280));
    const sCtx = scratch.getContext("2d");
    const frames: Array<{ t: number; b64: string }> = [];

    for (let i = 0; i < total; i++) {
      const t = (vid.duration * (i + 0.5)) / total;
      await seekVideo(vid, t);
      sCtx?.drawImage(vid, 0, 0, scratch.width, scratch.height);
      try {
        const b64 = scratch.toDataURL("image/jpeg", 0.6).split(",")[1] || "";
        if (b64) frames.push({ t, b64 });
      } catch {
        throw new Error(
          "Cross-origin video blocked frame sampling. Upload the video file locally for visual AI analysis."
        );
      }
      setStatusLabel(`Reading video ${Math.round(((i + 1) / total) * 100)}%…`);
    }
    return frames;
  };

  const getActiveGeminiKeys = (): string[] => {
    const s = getAppState();
    const list = (s.apiKeys.gemini_keys || [])
      .filter((k) => k.status !== "bad")
      .map((k) => k.key);
    const single = s.apiKeys.gemini_api_key?.trim();
    if (single && !list.includes(single)) list.unshift(single);
    return list;
  };

  const handleGenerateClips = async () => {
    try {
      const geminiKeys = getActiveGeminiKeys();

      if (sourceTab === "link") {
        const raw = linkInput.trim();
        if (!raw || !/^https?:\/\//i.test(raw)) {
          notify("error", "Paste a valid YouTube, Facebook, TikTok, or direct MP4 video link.");
          return;
        }

        const isYt = isYoutubeUrl(raw);
        const normalizedUrl = isYt ? normalizeYoutubeUrl(raw) : raw;

        if (isYt) {
          setStatusLabel("Fetching YouTube captions & analyzing stories…");
          setDownloadProgress({ step: "Step 1/2 · Resolving YouTube video…", pct: 35 });

          const fetchRes = await fetch("/api/ai-clipper/fetch-video", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ url: normalizedUrl }),
          });
          const fetchJson = await fetchRes.json();

          if (!geminiKeys.length) {
            notify(
              "error",
              "Add your free Gemini API key above first so Gemini can detect viral story timestamps."
            );
            return;
          }

          setDownloadProgress({ step: "Step 2/2 · Gemini AI finding viral stories…", pct: 75 });
          const analyzeRes = await fetch("/api/ai-clipper/analyze", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              youtubeUrl: normalizedUrl,
              title: fetchJson?.title,
              length: clipLength,
              count: clipCount,
              keys: geminiKeys,
            }),
          });
          const analyzeJson = await analyzeRes.json();
          if (!analyzeRes.ok) {
            throw new Error(analyzeJson?.error || "Gemini analysis failed");
          }

          const totalDur = Number(analyzeJson.duration) || 300;
          const aiClips = normalizeClipWindows(
            analyzeJson.clips || [],
            clipLength,
            totalDur
          );
          const padded = mergeClipLists(
            aiClips,
            buildEvenSegments(totalDur, clipLength, clipCount * 2),
            clipCount
          );

          setSourceLink(normalizedUrl);
          setSrcKind("link");
          setVideoTitle(analyzeJson.title || fetchJson?.title || "YouTube Video");
          setVideoSrc("");
          setClips(padded);
          setClipFx({});
          setSelectedIdx(0);
          setPlayTime(0);
          deductToken(1, "AI Clipper viral story analysis");
          notify(
            "success",
            `${padded.length} viral clips found! Load the local MP4 file below to preview & export with VoiceFX.`
          );
          return;
        }

        // Direct MP4 / social link check
        setStatusLabel("Resolving video link…");
        setDownloadProgress({ step: "Step 1/2 · Checking video stream…", pct: 40 });
        const fetchRes = await fetch("/api/ai-clipper/fetch-video", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ url: normalizedUrl }),
        });
        const fetchJson = await fetchRes.json();

        if (!fetchJson?.streamUrl) {
          throw new Error(
            fetchJson?.error ||
              "Social URL requires Upload or Media Library video in browser mode."
          );
        }

        setVideoSrc(fetchJson.streamUrl);
        setSourceLink(normalizedUrl);
        setSrcKind("link");
        setVideoTitle(fetchJson.title || "Video");
        await analyzeLoadedPlayer(geminiKeys, normalizedUrl);
        return;
      }

      if (sourceTab === "upload") {
        if (!uploadFile) {
          notify("error", "Choose a video file to upload first.");
          return;
        }
        const blobUrl = URL.createObjectURL(uploadFile);
        setVideoSrc(blobUrl);
        setSourceLink("");
        setSrcKind("upload");
        setVideoTitle(uploadFile.name.replace(/\.[^.]+$/, ""));
        await saveClipperBlob(uploadFile);
        await analyzeLoadedPlayer(geminiKeys);
        return;
      }

      if (sourceTab === "library") {
        const chosen = libraryVideos.find((v) => v.id === selectedLibraryId);
        if (!chosen) {
          notify("error", "Choose a video from your Media Library.");
          return;
        }
        setVideoSrc(chosen.url);
        setSourceLink("");
        setSrcKind("library");
        setVideoTitle(chosen.name.replace(/\.[^.]+$/, ""));
        await analyzeLoadedPlayer(geminiKeys);
      }
    } catch (err) {
      notify("error", err instanceof Error ? err.message : "Failed to generate clips");
    } finally {
      setStatusLabel("");
      setDownloadProgress(null);
    }
  };

  const analyzeLoadedPlayer = async (geminiKeys: string[], ytUrl?: string) => {
    await new Promise((r) => setTimeout(r, 80));
    const vid = videoRef.current;
    if (!vid) throw new Error("Video player unavailable.");
    await waitForMetadata(vid);

    const dur = Number.isFinite(vid.duration) ? vid.duration : 0;

    if (geminiKeys.length === 0) {
      const segments = buildEvenSegments(dur, clipLength, clipCount);
      setClips(segments);
      setClipFx({});
      setSelectedIdx(0);
      if (segments[0]) await seekVideo(vid, segments[0].start);
      notify(
        "info",
        `Generated ${segments.length} segments (no Gemini key connected for AI scoring).`
      );
      return;
    }

    setStatusLabel("Sampling video frames for Gemini…");
    const frames = await sampleVideoFrames(vid);
    setStatusLabel("Gemini is finding viral stories…");

    const res = await fetch("/api/ai-clipper/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        duration: dur,
        length: clipLength,
        count: clipCount,
        title: videoTitle,
        frames,
        ...(ytUrl ? { youtubeUrl: ytUrl } : {}),
        keys: geminiKeys,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data?.error || "Gemini analysis failed");
    }

    const aiClips = normalizeClipWindows(data.clips || [], clipLength, dur);
    const merged = mergeClipLists(
      aiClips,
      buildEvenSegments(dur, clipLength, clipCount * 2),
      clipCount
    );

    setClips(merged);
    setClipFx({});
    setSelectedIdx(0);
    if (merged[0]) await seekVideo(vid, merged[0].start);
    deductToken(1, "AI Clipper Gemini video analysis");
    notify("success", `${merged.length} viral clips found by Gemini!`);
  };

  const handleLoadSampleVideo = async () => {
    setSourceTab("link");
    setLinkInput(SAMPLE_DEMO_VIDEO);
    setVideoSrc(SAMPLE_DEMO_VIDEO);
    setSourceLink(SAMPLE_DEMO_VIDEO);
    setSrcKind("link");
    setVideoTitle("Demo Viral Reel");

    await new Promise((r) => setTimeout(r, 100));
    const vid = videoRef.current;
    if (!vid) return;
    try {
      await waitForMetadata(vid);
      const segments: ViralClip[] = [
        {
          start: 0,
          end: Math.min(15, vid.duration),
          title: "Opening Blaze Hook — High Impact Intro",
          score: 94,
          reason: "Fast visual motion in the first 3 seconds maximizes Reels thumb-stop rate.",
          captions: [
            { t: 0.5, text: "WAIT FOR THIS" },
            { t: 3.5, text: "INSANE CINEMATIC DROP" },
            { t: 7, text: "WATCH TILL THE END" },
          ],
        },
        {
          start: Math.min(5, Math.max(0, vid.duration - 10)),
          end: Math.min(vid.duration, 15),
          title: "Climax Action Sequence",
          score: 89,
          reason: "Strong payoff moment ideal for 9:16 vertical short-form retention.",
          captions: [
            { t: 5.5, text: "HERE IT COMES" },
            { t: 9, text: "UNREAL RESULTS" },
          ],
        },
      ];
      setClips(segments);
      setSelectedIdx(0);
      setVideoDuration(vid.duration);
      setScrubberStart(segments[0].start);
      setScrubberEnd(segments[0].end);
      await seekVideo(vid, 0);
      notify("success", "Demo video & viral clip timeline loaded — try VoiceFX and Export!");
    } catch (err) {
      notify("error", err instanceof Error ? err.message : "Could not load sample video");
    }
  };

  const selectClip = async (idx: number) => {
    if (idx < 0 || idx >= clips.length) return;
    const saved = clipFx[idx];
    if (saved) {
      setVideoLook(saved.look);
      setVoice(saved.voice);
    }
    setSelectedIdx(idx);
    const vid = videoRef.current;
    const target = clips[idx];
    if (target) {
      setScrubberStart(target.start);
      setScrubberEnd(target.end);
    }
    if (videoSrc && vid && target) {
      await seekVideo(vid, target.start);
    }
  };

  const handleLoadPreviewOnly = async () => {
    try {
      if (sourceTab === "upload") {
        if (!uploadFile) {
          notify("error", "Choose a video file first.");
          return;
        }
        const blobUrl = URL.createObjectURL(uploadFile);
        setVideoSrc(blobUrl);
        setSourceLink("");
        setSrcKind("upload");
        setVideoTitle(uploadFile.name.replace(/\.[^.]+$/, ""));
        void saveClipperBlob(uploadFile);
        await new Promise((r) => setTimeout(r, 80));
        if (videoRef.current) {
          await waitForMetadata(videoRef.current);
          const dur = videoRef.current.duration || 0;
          setVideoDuration(dur);
          setScrubberStart(0);
          setScrubberEnd(Math.min(dur, 60));
        }
        notify("success", "Video loaded! Play and drag timeline handles to pick any clip range.");
        return;
      }

      if (sourceTab === "library") {
        const chosen = libraryVideos.find((v) => v.id === selectedLibraryId);
        if (!chosen) {
          notify("error", "Choose a video from Media Library first.");
          return;
        }
        setVideoSrc(chosen.url);
        setSourceLink("");
        setSrcKind("library");
        setVideoTitle(chosen.name.replace(/\.[^.]+$/, ""));
        await new Promise((r) => setTimeout(r, 80));
        if (videoRef.current) {
          await waitForMetadata(videoRef.current);
          const dur = videoRef.current.duration || 0;
          setVideoDuration(dur);
          setScrubberStart(0);
          setScrubberEnd(Math.min(dur, 60));
        }
        notify("success", "Library video loaded on timeline!");
        return;
      }

      const raw = linkInput.trim();
      if (!raw || !/^https?:\/\//i.test(raw)) {
        notify("error", "Paste a direct MP4/WebM link or switch to Upload / Library.");
        return;
      }
      const res = await fetch("/api/ai-clipper/fetch-video", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: raw }),
      });
      const json = await res.json();
      if (!json?.streamUrl) {
        notify(
          "info",
          json?.error || "Use Upload or Library for full timeline scrubbing on this URL."
        );
        return;
      }
      setVideoSrc(json.streamUrl);
      setSourceLink(raw);
      setSrcKind("link");
      setVideoTitle(json.title || "Video");
    } catch (err) {
      notify("error", err instanceof Error ? err.message : "Could not load video preview");
    }
  };

  const handleCreateManualClips = async () => {
    try {
      let knownDur = videoDuration;

      if (!videoSrc) {
        if (sourceTab === "upload" && uploadFile) {
          const blobUrl = URL.createObjectURL(uploadFile);
          setVideoSrc(blobUrl);
          setSrcKind("upload");
          setVideoTitle(uploadFile.name.replace(/\.[^.]+$/, ""));
          void saveClipperBlob(uploadFile);
          await new Promise((r) => setTimeout(r, 80));
          if (videoRef.current) {
            await waitForMetadata(videoRef.current);
            knownDur = videoRef.current.duration || 0;
            setVideoDuration(knownDur);
          }
        } else if (sourceTab === "library" && selectedLibraryId) {
          const chosen = libraryVideos.find((v) => v.id === selectedLibraryId);
          if (chosen) {
            setVideoSrc(chosen.url);
            setSrcKind("library");
            setVideoTitle(chosen.name.replace(/\.[^.]+$/, ""));
            await new Promise((r) => setTimeout(r, 80));
            if (videoRef.current) {
              await waitForMetadata(videoRef.current);
              knownDur = videoRef.current.duration || 0;
              setVideoDuration(knownDur);
            }
          }
        } else if (sourceTab === "link" && linkInput.trim()) {
          const raw = linkInput.trim();
          const res = await fetch("/api/ai-clipper/fetch-video", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ url: raw }),
          });
          const json = await res.json();
          if (json?.title) setVideoTitle(json.title);
          if (json?.streamUrl) {
            setVideoSrc(json.streamUrl);
            setSourceLink(raw);
            setSrcKind("link");
            await new Promise((r) => setTimeout(r, 80));
            if (videoRef.current) {
              await waitForMetadata(videoRef.current);
              knownDur = videoRef.current.duration || 0;
              setVideoDuration(knownDur);
            }
          } else {
            setSourceLink(raw);
            setSrcKind("link");
          }
        }
      }

      const { clips: built, error } = buildManualClips(manualRanges, knownDur);
      if (error) {
        notify("error", error);
        return;
      }

      setClips(built);
      setClipFx({});
      setSelectedIdx(0);
      if (built[0]) {
        setScrubberStart(built[0].start);
        setScrubberEnd(built[0].end);
        if (videoRef.current && videoSrc) {
          await seekVideo(videoRef.current, built[0].start);
        }
      }
      notify(
        "success",
        `${built.length} manual clip(s) created! Preview, adjust effects/VoiceFX, and download.`
      );
    } catch (err) {
      notify("error", err instanceof Error ? err.message : "Failed to create manual clips");
    }
  };

  const handleUpdateClipFromScrubber = (startSec: number, endSec: number) => {
    if (!clips[selectedIdx]) return;
    setClips((prev) =>
      prev.map((c, idx) =>
        idx === selectedIdx
          ? {
              ...c,
              start: Math.round(startSec * 10) / 10,
              end: Math.round(endSec * 10) / 10,
            }
          : c
      )
    );
    notify(
      "success",
      `Updated Clip ${selectedIdx + 1} range to ${formatDuration(startSec)} – ${formatDuration(endSec)}`
    );
  };

  const handleAddClipFromScrubber = (startSec: number, endSec: number) => {
    const newClip: ViralClip = {
      start: Math.round(startSec * 10) / 10,
      end: Math.round(endSec * 10) / 10,
      title: `Manual Clip (${formatDuration(startSec)} – ${formatDuration(endSec)})`,
      score: 100,
      reason: "Created via Interactive Timeline Trim — ready for effects, captions, and export.",
      captions: [],
    };
    const nextClips = [...clips, newClip];
    setClips(nextClips);
    setSelectedIdx(nextClips.length - 1);
    setScrubberStart(newClip.start);
    setScrubberEnd(newClip.end);
    notify("success", `Added new clip (${formatDuration(startSec)} – ${formatDuration(endSec)})`);
  };

  const togglePlay = async () => {
    const vid = videoRef.current;
    if (!vid || !videoSrc) {
      notify("info", "Load a local video or upload a file to preview playback.");
      return;
    }
    try {
      await waitForMetadata(vid);
      ensureAudioPipeline();
      if (vid.paused) {
        await vid.play();
        setIsPlaying(true);
      } else {
        vid.pause();
        setIsPlaying(false);
      }
    } catch (err) {
      notify("error", err instanceof Error ? err.message : "Playback failed");
    }
  };

  const renderClipToFile = async (
    idx: number,
    onPct: (pct: number) => void
  ): Promise<File> => {
    const vid = videoRef.current;
    const canvas = canvasRef.current;
    const clip = clips[idx];
    if (!vid || !canvas || !clip || !videoSrc) {
      throw new Error("Load a video file first before exporting.");
    }

    await waitForMetadata(vid);
    ensureAudioPipeline();
    const pipe = audioPipeRef.current;
    if (!pipe) throw new Error("Audio pipeline unavailable.");

    const saved = clipFx[idx];
    if (saved) {
      setVideoLook(saved.look);
      setVoice(saved.voice);
      liveStateRef.current.look = saved.look;
      await new Promise((r) => setTimeout(r, 120));
    }

    setSelectedIdx(idx);
    liveStateRef.current.clip = clip;
    liveStateRef.current.exporting = true;

    try {
      pipe.out?.disconnect(pipe.ac.destination);
    } catch {
      // Ignore if not connected
    }

    vid.pause();
    await seekVideo(vid, clip.start);

    const stream = new MediaStream([
      ...canvas.captureStream(30).getVideoTracks(),
      ...pipe.dest.stream.getAudioTracks(),
    ]);

    const mimeType =
      [
        "video/mp4;codecs=avc1,mp4a",
        "video/webm;codecs=vp9,opus",
        "video/webm",
      ].find((m) => MediaRecorder.isTypeSupported(m)) || "video/webm";

    const recorder = new MediaRecorder(stream, {
      mimeType,
      videoBitsPerSecond: 6_000_000,
    });
    const chunks: Blob[] = [];
    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunks.push(e.data);
    };
    const stopped = new Promise<void>((resolve) => {
      recorder.onstop = () => resolve();
    });

    recorder.start(400);
    await vid.play().catch(() => undefined);

    await new Promise<void>((resolve) => {
      const span = Math.max(0.5, clip.end - clip.start);
      const timer = setInterval(() => {
        onPct(Math.min(100, ((vid.currentTime - clip.start) / span) * 100));
        if (vid.currentTime >= clip.end || vid.ended) {
          clearInterval(timer);
          resolve();
        }
      }, 200);
    });

    vid.pause();
    recorder.stop();
    await stopped;

    liveStateRef.current.exporting = false;
    pipe.out?.connect(pipe.ac.destination);
    setIsPlaying(false);

    const ext = mimeType.includes("mp4") ? "mp4" : "webm";
    const safeTitle =
      clip.title
        .replace(/[^\w\s-]/g, "")
        .trim()
        .slice(0, 50) || videoTitle;
    const cleanMime = mimeType.split(";")[0];

    return new File(
      [new Blob(chunks, { type: cleanMime })],
      `Clip_${String(idx + 1).padStart(2, "0")}_${safeTitle}.${ext}`,
      { type: cleanMime }
    );
  };

  const handleDownloadClip = async (idx: number) => {
    try {
      setExportProgress(0);
      const file = await renderClipToFile(idx, (p) => setExportProgress(p));
      const a = document.createElement("a");
      a.href = URL.createObjectURL(file);
      a.download = file.name;
      a.click();
      notify("success", `Downloaded ${file.name}`);
    } catch (err) {
      notify("error", err instanceof Error ? err.message : "Export failed");
    } finally {
      setExportProgress(null);
    }
  };

  const handleSendAllToLibrary = async () => {
    if (!videoSrc || clips.length === 0) {
      notify("error", "Load a video and generate clips first.");
      return;
    }
    try {
      for (let i = 0; i < clips.length; i++) {
        setStatusLabel(`Exporting clip ${i + 1}/${clips.length}…`);
        setExportProgress(0);
        const file = await renderClipToFile(i, (p) => setExportProgress(p));
        const mediaId = `clip_${Date.now()}_${i}`;
        await saveMediaBlob(mediaId, file);
        const appState = getAppState();
        appState.mediaFiles.unshift({
          id: mediaId,
          name: file.name,
          storage_path: `ai-clipper/${file.name}`,
          url: URL.createObjectURL(file),
          size: file.size,
          mime_type: file.type,
          duration: Math.round(clips[i].end - clips[i].start),
          created_at: new Date().toLocaleDateString(),
        });
        appState.profile.storage_used += file.size;
        saveAppState(appState);
      }
      notify("success", `${clips.length} rendered clips saved to Media Library!`);
    } catch (err) {
      notify("error", err instanceof Error ? err.message : "Failed to send clips");
    } finally {
      setStatusLabel("");
      setExportProgress(null);
    }
  };

  const handleAttachLocalVideo = (file: File) => {
    videoRef.current?.pause();
    setIsPlaying(false);
    const url = URL.createObjectURL(file);
    setVideoSrc(url);
    setSrcKind("upload");
    void saveClipperBlob(file);
    setTimeout(() => {
      const vid = videoRef.current;
      const current = clips[selectedIdx];
      if (vid && current) {
        void waitForMetadata(vid)
          .then(() => seekVideo(vid, current.start))
          .catch(() => notify("error", "Could not decode this video file."));
      }
    }, 100);
    notify("success", "Local video attached — press Play or Download clip!");
  };

  const handleClearAll = async () => {
    videoRef.current?.pause();
    await clearClipperDb();
    setClips([]);
    setClipFx({});
    setSelectedIdx(0);
    setVideoSrc("");
    setVideoDuration(0);
    setSourceLink("");
    setIsPlaying(false);
    setLinkInput("");
    setUploadFile(null);
    notify("info", "Cleared AI Clipper workspace.");
  };

  const busy = !!statusLabel || exportProgress !== null;
  const currentClip = clips[selectedIdx];

  return (
    <DashboardLayout>
      <div className="mx-auto max-w-7xl space-y-6">
        {/* Page Heading matching screenshot */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-rose-500">
              AI Clipper
            </h1>
            <p className="text-xs text-neutral-400 mt-1">
              Google Gemini finds complete viral stories — captions, effects and voice changer built in.
            </p>
          </div>
          <Link
            href="/app/media"
            className="inline-flex items-center gap-2 self-start sm:self-auto px-3.5 py-2 rounded-lg bg-[#150f14] hover:bg-white/[0.06] border border-white/10 text-xs font-medium text-neutral-200 transition"
          >
            <Library className="w-4 h-4 text-neutral-300" />
            Media Library
          </Link>
        </div>

        {/* Inline Toast Banner */}
        {toast && (
          <div
            className={`p-3.5 rounded-xl border text-xs flex items-center gap-2.5 ${
              toast.type === "success"
                ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
                : toast.type === "error"
                  ? "bg-rose-500/10 border-rose-500/30 text-rose-300"
                  : "bg-amber-500/10 border-amber-500/30 text-amber-200"
            }`}
          >
            {toast.type === "success" ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : toast.type === "error" ? (
              <AlertCircle className="w-4 h-4 shrink-0" />
            ) : (
              <Info className="w-4 h-4 shrink-0" />
            )}
            <span>{toast.text}</span>
          </div>
        )}

        {/* Main 2-column Workspace */}
        <div className="grid gap-5 lg:grid-cols-[360px_1fr] items-start">
          {/* LEFT COLUMN */}
          <div className="space-y-5">
            {/* Card 1: Gemini Key + Source + Clip Settings */}
            <div className="p-4 rounded-xl bg-[#150f14] border border-white/10">
              <GeminiKeysPanel onNotify={notify} />

              {/* Source Tabs */}
              <div className="mt-4 grid grid-cols-3 gap-1.5">
                {[
                  { id: "link" as const, label: "Link", icon: Link2 },
                  { id: "upload" as const, label: "Upload", icon: Upload },
                  { id: "library" as const, label: "Library", icon: Library },
                ].map((tab) => {
                  const Icon = tab.icon;
                  const active = sourceTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setSourceTab(tab.id)}
                      className={`py-2 px-2 rounded-lg text-xs font-medium border flex items-center justify-center gap-1.5 transition ${
                        active
                          ? "bg-white/[0.08] border-white/20 text-white"
                          : "bg-black/30 border-white/10 text-neutral-400 hover:text-neutral-200"
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              {/* Source Input Body */}
              <div className="mt-3">
                {sourceTab === "link" && (
                  <div>
                    <input
                      type="text"
                      value={linkInput}
                      onChange={(e) => setLinkInput(e.target.value)}
                      placeholder="YouTube / Facebook / TikTok link"
                      className="w-full px-3 py-2.5 rounded-lg bg-black/40 border border-white/10 text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-rose-500 transition"
                    />
                    <div className="mt-1.5 flex items-start justify-between gap-2">
                      <p className="text-[11px] text-neutral-400 leading-snug">
                        YouTube links give the best AI result (full voice + captions). 1 download token.
                      </p>
                      <button
                        type="button"
                        onClick={() => void handleLoadSampleVideo()}
                        className="text-[10px] text-rose-400 hover:text-rose-300 underline shrink-0"
                      >
                        Try demo
                      </button>
                    </div>
                  </div>
                )}

                {sourceTab === "upload" && (
                  <div className="space-y-2">
                    <input
                      type="file"
                      accept="video/*"
                      onChange={(e) => setUploadFile(e.target.files?.[0] ?? null)}
                      className="w-full text-xs text-neutral-300 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:bg-rose-500/20 file:text-rose-300 file:text-xs file:font-semibold hover:file:bg-rose-500/30 cursor-pointer bg-black/40 border border-white/10 rounded-lg p-1.5"
                    />
                    {uploadFile && (
                      <p className="text-[11px] text-emerald-400 truncate">
                        Selected: {uploadFile.name}
                      </p>
                    )}
                  </div>
                )}

                {sourceTab === "library" && (
                  <select
                    value={selectedLibraryId}
                    onChange={(e) => setSelectedLibraryId(e.target.value)}
                    className="w-full h-10 rounded-lg border border-white/10 bg-black/40 px-3 text-xs text-white focus:outline-none focus:border-rose-500"
                  >
                    <option value="">
                      {libraryVideos.length > 0
                        ? "Choose a video…"
                        : "No videos in Media Library yet"}
                    </option>
                    {libraryVideos.map((vid) => (
                      <option key={vid.id} value={vid.id}>
                        {vid.name}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {/* Mode Switch: AI Auto vs Manual Trim */}
              <div className="mt-4 grid grid-cols-2 gap-1.5 p-1 rounded-lg bg-black/40 border border-white/10">
                <button
                  type="button"
                  onClick={() => setClipMode("ai")}
                  className={`py-1.5 px-2 rounded-md text-[11px] font-semibold flex items-center justify-center gap-1.5 transition ${
                    clipMode === "ai"
                      ? "bg-rose-500 text-white shadow-sm"
                      : "text-neutral-400 hover:text-white"
                  }`}
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  AI Auto (Gemini)
                </button>
                <button
                  type="button"
                  onClick={() => setClipMode("manual")}
                  className={`py-1.5 px-2 rounded-md text-[11px] font-semibold flex items-center justify-center gap-1.5 transition ${
                    clipMode === "manual"
                      ? "bg-rose-500 text-white shadow-sm"
                      : "text-neutral-400 hover:text-white"
                  }`}
                >
                  <Scissors className="w-3.5 h-3.5" />
                  Manual Trim
                </button>
              </div>

              {clipMode === "ai" ? (
                <>
                  {/* Clip length */}
                  <label className="mt-4 block text-xs font-medium text-neutral-200">
                    Clip length
                  </label>
                  <div className="mt-2 grid grid-cols-4 gap-1.5">
                    {[30, 60, 90, 0].map((len) => {
                      const active = clipLength === len;
                      return (
                        <button
                          key={len}
                          type="button"
                          onClick={() => setClipLength(len)}
                          className={`py-2 rounded-lg text-xs font-semibold border transition ${
                            active
                              ? "bg-rose-500 border-rose-500 text-white shadow-glow-sm"
                              : "bg-black/30 border-white/10 text-neutral-300 hover:bg-white/[0.04]"
                          }`}
                        >
                          {len ? `${len}s` : "Auto"}
                        </button>
                      );
                    })}
                  </div>

                  {/* Number of clips */}
                  <label className="mt-4 block text-xs font-medium text-neutral-200">
                    Number of clips
                  </label>
                  <div className="mt-2 grid grid-cols-5 gap-1.5">
                    {[3, 5, 8, 10, 15].map((cnt) => {
                      const active = clipCount === cnt;
                      return (
                        <button
                          key={cnt}
                          type="button"
                          onClick={() => setClipCount(cnt)}
                          className={`py-2 rounded-lg text-xs font-semibold border transition ${
                            active
                              ? "bg-rose-500 border-rose-500 text-white shadow-glow-sm"
                              : "bg-black/30 border-white/10 text-neutral-300 hover:bg-white/[0.04]"
                          }`}
                        >
                          {cnt}
                        </button>
                      );
                    })}
                  </div>

                  {/* Primary CTA */}
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleGenerateClips()}
                    className="mt-5 w-full py-2.5 px-4 rounded-lg bg-gradient-to-r from-rose-500 to-rose-600 hover:from-rose-600 hover:to-rose-700 text-white text-xs font-bold shadow-glow-sm transition flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    {statusLabel ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>{statusLabel}</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-4 h-4" />
                        <span>Generate Viral Clips</span>
                      </>
                    )}
                  </button>
                </>
              ) : (
                <div className="mt-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-neutral-200">
                      Manual Time Ranges (No AI Key Needed)
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setManualRanges((prev) => [
                          ...prev,
                          {
                            id: `mr_${Date.now()}`,
                            startText: "01:30",
                            endText: "02:50",
                            title: "",
                          },
                        ])
                      }
                      className="text-[11px] font-semibold text-rose-400 hover:text-rose-300 flex items-center gap-1"
                    >
                      <Plus className="w-3 h-3" /> Add range
                    </button>
                  </div>

                  <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                    {manualRanges.map((rng, idx) => (
                      <div
                        key={rng.id}
                        className="p-2.5 rounded-lg bg-black/40 border border-white/10 space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10px] font-semibold text-neutral-400">
                            Clip Range #{idx + 1}
                          </span>
                          {manualRanges.length > 1 && (
                            <button
                              type="button"
                              onClick={() =>
                                setManualRanges((prev) =>
                                  prev.filter((item) => item.id !== rng.id)
                                )
                              }
                              className="text-neutral-500 hover:text-rose-400"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="block text-[10px] text-neutral-400 mb-1">
                              Start (MM:SS)
                            </label>
                            <input
                              type="text"
                              value={rng.startText}
                              onChange={(e) =>
                                setManualRanges((prev) =>
                                  prev.map((item) =>
                                    item.id === rng.id
                                      ? { ...item, startText: e.target.value }
                                      : item
                                  )
                                )
                              }
                              placeholder="01:30"
                              className="w-full px-2.5 py-1.5 rounded-md bg-black/50 border border-white/10 text-xs font-mono text-white focus:outline-none focus:border-rose-500"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] text-neutral-400 mb-1">
                              End (MM:SS)
                            </label>
                            <input
                              type="text"
                              value={rng.endText}
                              onChange={(e) =>
                                setManualRanges((prev) =>
                                  prev.map((item) =>
                                    item.id === rng.id
                                      ? { ...item, endText: e.target.value }
                                      : item
                                  )
                                )
                              }
                              placeholder="02:50"
                              className="w-full px-2.5 py-1.5 rounded-md bg-black/50 border border-white/10 text-xs font-mono text-white focus:outline-none focus:border-rose-500"
                            />
                          </div>
                        </div>
                        <input
                          type="text"
                          value={rng.title}
                          onChange={(e) =>
                            setManualRanges((prev) =>
                              prev.map((item) =>
                                item.id === rng.id
                                  ? { ...item, title: e.target.value }
                                  : item
                              )
                            )
                          }
                          placeholder="Optional clip title (e.g. Podcast Highlight)"
                          className="w-full px-2.5 py-1.5 rounded-md bg-black/50 border border-white/10 text-[11px] text-white placeholder-neutral-500 focus:outline-none focus:border-rose-500"
                        />
                      </div>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 gap-2 pt-1">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleCreateManualClips()}
                      className="w-full py-2.5 px-4 rounded-lg bg-gradient-to-r from-rose-500 to-rose-600 hover:from-rose-600 hover:to-rose-700 text-white text-xs font-bold shadow-glow-sm transition flex items-center justify-center gap-2 disabled:opacity-50"
                    >
                      <Scissors className="w-4 h-4" />
                      <span>Create Manual Clip(s)</span>
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleLoadPreviewOnly()}
                      className="w-full py-2 px-3 rounded-lg bg-white/[0.06] hover:bg-white/[0.1] border border-white/10 text-[11px] font-semibold text-neutral-200 transition"
                    >
                      Load Video & Scrub on Timeline First
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Card 2: Format, Captions & Video Effect */}
            <div className="p-4 rounded-xl bg-[#150f14] border border-white/10">
              <label className="block text-xs font-medium text-neutral-200">
                Format
              </label>
              <div className="mt-2 grid grid-cols-2 gap-1.5">
                {FORMAT_OPTIONS.map((opt) => {
                  const active = format === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setFormat(opt.id)}
                      className={`py-2 px-3 rounded-lg text-xs font-semibold border transition ${
                        active
                          ? "bg-rose-500 border-rose-500 text-white shadow-glow-sm"
                          : "bg-black/30 border-white/10 text-neutral-300 hover:bg-white/[0.04]"
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>

              {/* Hormozi yellow captions switch */}
              <div className="mt-4 flex items-center justify-between">
                <span className="text-xs font-medium text-neutral-200">
                  Hormozi yellow captions
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={captionsEnabled}
                  onClick={() => setCaptionsEnabled((v) => !v)}
                  className={`w-10 h-5 rounded-full transition relative ${
                    captionsEnabled ? "bg-rose-500" : "bg-white/15"
                  }`}
                >
                  <span
                    className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition-transform ${
                      captionsEnabled ? "left-5" : "left-0.5"
                    }`}
                  />
                </button>
              </div>

              {/* Video effect */}
              <label className="mt-4 block text-xs font-medium text-neutral-200">
                Video effect
              </label>
              <div className="mt-2 grid grid-cols-2 gap-1.5">
                {VIDEO_EFFECTS.map((fx) => {
                  const active = videoLook === fx.id;
                  return (
                    <button
                      key={fx.id}
                      type="button"
                      onClick={() => applyLook(fx.id)}
                      className={`py-2 px-2.5 rounded-lg text-xs font-semibold border transition truncate ${
                        active
                          ? "bg-rose-500 border-rose-500 text-white shadow-glow-sm"
                          : "bg-black/30 border-white/10 text-neutral-300 hover:bg-white/[0.04]"
                      }`}
                    >
                      {fx.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Card 3: Voice changer (live) */}
            <div className="p-4 rounded-xl bg-[#150f14] border border-white/10">
              <div className="flex items-center gap-2 text-xs font-semibold text-white">
                <WandSparkles className="w-4 h-4 text-rose-500" />
                <span>Voice changer (live)</span>
              </div>

              <div className="mt-2.5 grid grid-cols-3 gap-1.5">
                {VOICE_PRESETS.map((preset) => {
                  const active = voice.preset === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => applyVoice({ ...voice, preset: preset.id })}
                      className={`py-2 px-1.5 rounded-lg text-[11px] font-semibold border transition flex items-center justify-center gap-1 truncate ${
                        active
                          ? "bg-rose-500 border-rose-500 text-white shadow-glow-sm"
                          : "bg-black/30 border-white/10 text-neutral-300 hover:bg-white/[0.04]"
                      }`}
                    >
                      <span>{preset.emoji}</span>
                      <span className="truncate">{preset.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Pitch slider */}
              <div className="mt-4">
                <div className="flex items-center justify-between text-xs font-medium text-neutral-200 mb-1.5">
                  <span>
                    Pitch: {voice.pitch > 0 ? `+${voice.pitch}` : voice.pitch}
                  </span>
                </div>
                <input
                  type="range"
                  min={-12}
                  max={12}
                  step={1}
                  value={voice.pitch}
                  onChange={(e) =>
                    applyVoice({ ...voice, pitch: Number(e.target.value) })
                  }
                  className="w-full accent-rose-500 cursor-pointer"
                />
              </div>

              {/* Voice tone slider */}
              <div className="mt-3">
                <div className="flex items-center justify-between text-xs font-medium text-neutral-200 mb-1.5">
                  <span>Voice tone: Low ← → High</span>
                </div>
                <input
                  type="range"
                  min={-1}
                  max={1}
                  step={0.1}
                  value={voice.tone}
                  onChange={(e) =>
                    applyVoice({ ...voice, tone: Number(e.target.value) })
                  }
                  className="w-full accent-rose-500 cursor-pointer"
                />
              </div>

              {/* Noise cancellation switch */}
              <div className="mt-4 flex items-center justify-between">
                <span className="text-xs font-medium text-neutral-200">
                  Noise cancellation
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={voice.anc}
                  onClick={() => applyVoice({ ...voice, anc: !voice.anc })}
                  className={`w-10 h-5 rounded-full transition relative ${
                    voice.anc ? "bg-rose-500" : "bg-white/15"
                  }`}
                >
                  <span
                    className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition-transform ${
                      voice.anc ? "left-5" : "left-0.5"
                    }`}
                  />
                </button>
              </div>
            </div>
          </div>

          {/* RIGHT COLUMN: Canvas Stage + Viral Clips Grid */}
          <div className="space-y-5">
            {/* Preview Stage Card */}
            <div className="p-5 rounded-xl bg-[#150f14] border border-white/10 flex flex-col items-center">
              <video
                ref={videoRef}
                src={videoSrc || undefined}
                playsInline
                crossOrigin={
                  videoSrc && !videoSrc.startsWith("blob:") ? "anonymous" : undefined
                }
                className="hidden"
                onLoadedMetadata={(e) => {
                  const dur = e.currentTarget.duration;
                  if (Number.isFinite(dur) && dur > 0) {
                    setVideoDuration(dur);
                    if (clips.length === 0) {
                      setScrubberStart(0);
                      setScrubberEnd(Math.min(dur, 60));
                    }
                  }
                }}
                onPause={() => setIsPlaying(false)}
              />

              {videoSrc ? (
                <canvas
                  ref={canvasRef}
                  className="max-h-[62vh] w-auto max-w-full rounded-lg bg-black border border-white/10"
                />
              ) : (
                <div className="flex h-72 w-full flex-col items-center justify-center gap-2.5 text-neutral-400">
                  {downloadProgress ? (
                    <div className="w-full max-w-sm space-y-3 px-4 text-center">
                      <Loader2 className="mx-auto h-9 w-9 animate-spin text-rose-500" />
                      <p className="text-xs font-medium text-white">
                        {downloadProgress.step}
                      </p>
                      <div className="w-full h-1.5 rounded-full bg-white/10 overflow-hidden">
                        <div
                          className="h-full bg-rose-500 transition-all"
                          style={{ width: `${downloadProgress.pct ?? 20}%` }}
                        />
                      </div>
                    </div>
                  ) : (
                    <>
                      <Scissors className="h-10 w-10 text-rose-500" />
                      <span className="text-xs font-medium text-neutral-400">
                        {clips.length > 0
                          ? "Attach a local video file to preview & render these AI clips"
                          : "AI Clipper"}
                      </span>
                    </>
                  )}
                  <canvas ref={canvasRef} className="hidden" />
                </div>
              )}

              {/* Transport & Export Controls */}
              {(videoSrc || clips.length > 0) && (
                <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                  {clips.length > 0 && (
                    <button
                      type="button"
                      disabled={busy || selectedIdx === 0}
                      onClick={() => void selectClip(selectedIdx - 1)}
                      className="px-3 py-1.5 rounded-lg border border-white/10 bg-black/30 hover:bg-white/[0.06] text-xs font-medium text-neutral-200 flex items-center gap-1 disabled:opacity-40"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                      Previous
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={busy || !videoSrc}
                    onClick={() => void togglePlay()}
                    className="px-4 py-1.5 rounded-lg bg-rose-500 hover:bg-rose-600 text-white text-xs font-semibold flex items-center gap-1.5 disabled:opacity-40"
                  >
                    {isPlaying ? (
                      <>
                        <Pause className="w-3.5 h-3.5" />
                        Pause
                      </>
                    ) : (
                      <>
                        <Play className="w-3.5 h-3.5" />
                        Play
                      </>
                    )}
                  </button>

                  {clips.length > 0 && (
                    <button
                      type="button"
                      disabled={busy || selectedIdx >= clips.length - 1}
                      onClick={() => void selectClip(selectedIdx + 1)}
                      className="px-3 py-1.5 rounded-lg border border-white/10 bg-black/30 hover:bg-white/[0.06] text-xs font-medium text-neutral-200 flex items-center gap-1 disabled:opacity-40"
                    >
                      Next
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  )}

                  {videoSrc && videoDuration > 0 && (
                <TimelineRangeScrubber
                  duration={videoDuration}
                  playTime={playTime}
                  rangeStart={scrubberStart}
                  rangeEnd={scrubberEnd}
                  hasActiveClip={!!currentClip}
                  disabled={busy}
                  onSeek={(t) => {
                    const vid = videoRef.current;
                    if (vid) {
                      vid.currentTime = t;
                      setPlayTime(t);
                    }
                  }}
                  onRangeChange={(s, e) => {
                    setScrubberStart(s);
                    setScrubberEnd(e);
                  }}
                  onUpdateActiveClip={handleUpdateClipFromScrubber}
                  onAddClipFromRange={handleAddClipFromScrubber}
                />
              )}

              {currentClip && (
                    <button
                      type="button"
                      disabled={busy || !videoSrc}
                      onClick={() => void handleDownloadClip(selectedIdx)}
                      className="px-3 py-1.5 rounded-lg border border-white/10 bg-black/30 hover:bg-white/[0.06] text-xs font-medium text-neutral-200 flex items-center gap-1.5 disabled:opacity-40"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Download clip
                    </button>
                  )}

                  {clips.length > 0 && (
                    <button
                      type="button"
                      disabled={busy || !videoSrc}
                      onClick={() => void handleSendAllToLibrary()}
                      className="px-3 py-1.5 rounded-lg bg-white/[0.08] hover:bg-white/[0.14] text-xs font-medium text-white flex items-center gap-1.5 disabled:opacity-40"
                    >
                      <FolderInput className="w-3.5 h-3.5" />
                      Send all to Media Library
                    </button>
                  )}

                  {clips.length > 0 && !videoSrc && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => localPickerRef.current?.click()}
                      className="px-3 py-1.5 rounded-lg bg-amber-500/20 border border-amber-500/40 hover:bg-amber-500/30 text-xs font-semibold text-amber-200 flex items-center gap-1.5"
                    >
                      <HardDrive className="w-3.5 h-3.5" />
                      Load local video
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleClearAll()}
                    className="px-3 py-1.5 rounded-lg text-xs font-medium text-neutral-400 hover:text-rose-400 flex items-center gap-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Clear data
                  </button>

                  <input
                    ref={localPickerRef}
                    type="file"
                    accept="video/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      e.target.value = "";
                      if (f) handleAttachLocalVideo(f);
                    }}
                  />
                </div>
              )}

              {videoSrc && videoDuration > 0 && (
                <TimelineRangeScrubber
                  duration={videoDuration}
                  playTime={playTime}
                  rangeStart={scrubberStart}
                  rangeEnd={scrubberEnd}
                  hasActiveClip={!!currentClip}
                  disabled={busy}
                  onSeek={(t) => {
                    const vid = videoRef.current;
                    if (vid) {
                      vid.currentTime = t;
                      setPlayTime(t);
                    }
                  }}
                  onRangeChange={(s, e) => {
                    setScrubberStart(s);
                    setScrubberEnd(e);
                  }}
                  onUpdateActiveClip={handleUpdateClipFromScrubber}
                  onAddClipFromRange={handleAddClipFromScrubber}
                />
              )}

              {currentClip && (
                <p className="mt-3 flex items-center gap-1.5 text-xs font-semibold text-white">
                  <Sparkles className="w-3.5 h-3.5 text-rose-500" />
                  <span>
                    Clip {selectedIdx + 1}/{clips.length} ·{" "}
                    {formatDuration(
                      Math.max(0, Math.min(playTime, currentClip.end) - currentClip.start)
                    )}{" "}
                    / {formatDuration(currentClip.end - currentClip.start)}
                  </span>
                </p>
              )}

              {clips.length > 0 && (
                <p className="mt-1 text-[11px] text-neutral-400 text-center">
                  Voice changer and video effect apply per selected clip — customize each clip individually.
                </p>
              )}

              {exportProgress !== null && (
                <div className="mt-3 w-full max-w-md space-y-1.5">
                  <div className="w-full h-1.5 rounded-full bg-white/10 overflow-hidden">
                    <div
                      className="h-full bg-rose-500 transition-all"
                      style={{ width: `${Math.round(exportProgress)}%` }}
                    />
                  </div>
                  <p className="text-center text-[11px] text-neutral-400">
                    Rendering {Math.round(exportProgress)}% — keep this tab open
                  </p>
                </div>
              )}
            </div>

            {/* Generated Viral Clips Grid */}
            {clips.length > 0 && (
              <div className="grid gap-3 md:grid-cols-2">
                {clips.map((clip, idx) => {
                  const active = idx === selectedIdx;
                  const fx = clipFx[idx];
                  const lookLabel = fx
                    ? VIDEO_EFFECTS.find((e) => e.id === fx.look)?.label
                    : null;
                  const voiceLabel = fx
                    ? VOICE_PRESETS.find((v) => v.id === fx.voice.preset)?.label
                    : null;

                  return (
                    <button
                      key={`${clip.start}-${idx}`}
                      type="button"
                      disabled={busy}
                      onClick={() => void selectClip(idx)}
                      className={`rounded-xl border p-4 text-left transition ${
                        active
                          ? "border-rose-500 bg-rose-500/10"
                          : "border-white/10 bg-[#150f14] hover:border-rose-500/40"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-white truncate">
                          {idx + 1}. {clip.title}
                        </span>
                        <span className="flex shrink-0 items-center gap-1 rounded-full bg-rose-500/15 px-2 py-0.5 text-[11px] font-bold text-rose-400">
                          <Flame className="h-3 w-3" />
                          {clip.score ? clip.score : "Unscored"}
                        </span>
                      </div>

                      <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px] text-neutral-400">
                        <span className="rounded bg-rose-500/15 px-1.5 py-0.5 font-bold text-rose-400">
                          {formatDuration(clip.end - clip.start)}
                        </span>
                        <span>
                          {formatDuration(clip.start)} – {formatDuration(clip.end)}
                        </span>
                        {fx && (
                          <span className="text-neutral-300">
                            · {lookLabel} · {voiceLabel}
                          </span>
                        )}
                      </div>

                      {clip.reason && (
                        <p className="mt-2 line-clamp-2 text-xs text-neutral-400 leading-relaxed">
                          {clip.reason}
                        </p>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
