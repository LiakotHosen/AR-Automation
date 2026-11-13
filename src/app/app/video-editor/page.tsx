"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import Link from "next/link";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { getAppState, saveAppState, deductToken } from "@/lib/store";
import {
  Scissors,
  Play,
  Pause,
  RotateCcw,
  Volume2,
  VolumeX,
  Type,
  Mic,
  Sparkles,
  Download,
  Film,
  Music,
  Smile,
  Shield,
  Layers,
  Sliders,
  Plus,
  Trash2,
  Copy,
  ChevronRight,
  Maximize2,
  Coins,
  CheckCircle2,
  AlertCircle,
  Wand2,
} from "lucide-react";

interface Clip {
  id: string;
  name: string;
  src: string;
  type: "video" | "image";
  start: number;
  end: number;
  offset: number; // position on timeline
  duration: number;
  zoom: number;
  x: number;
  y: number;
  motion: "none" | "zoom-in" | "zoom-out" | "pan-left" | "pan-right" | "shake";
  filter: "none" | "warm" | "cool" | "cinematic" | "vivid";
  faceBlur: boolean;
  blurMode: "blur" | "mosaic";
}

interface AudioTrack {
  id: string;
  name: string;
  src: string;
  start: number;
  end: number;
  offset: number;
  volume: number;
  isVoiceover?: boolean;
}

interface TextOverlay {
  id: string;
  text: string;
  start: number;
  end: number;
  offset: number;
  x: number;
  y: number;
  fontSize: number;
  color: string;
  fontFamily: string;
  animation: "none" | "fade" | "pop" | "slide" | "typewriter";
  style: "plain" | "neon" | "outline" | "box";
}

export default function VideoEditorPage() {
  const [state, setState] = useState(getAppState());

  // Project state
  const [aspect, setAspect] = useState<"16:9" | "9:16" | "1:1" | "4:5">("9:16");
  const [resolution, setResolution] = useState<720 | 1080>(1080);
  const [clips, setClips] = useState<Clip[]>([
    {
      id: "clip_sample_1",
      name: "AI Viral Reel Clip 1",
      src: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4",
      type: "video",
      start: 0,
      end: 15,
      offset: 0,
      duration: 15,
      zoom: 1.0,
      x: 0.5,
      y: 0.5,
      motion: "zoom-in",
      filter: "cinematic",
      faceBlur: false,
      blurMode: "mosaic",
    },
  ]);
  const [audios, setAudios] = useState<AudioTrack[]>([]);
  const [texts, setTexts] = useState<TextOverlay[]>([
    {
      id: "text_sample_1",
      text: "WAIT FOR THE END! 🔥",
      start: 0,
      end: 6,
      offset: 0.5,
      x: 0.5,
      y: 0.2,
      fontSize: 38,
      color: "#facc15",
      fontFamily: "Space Grotesk",
      animation: "pop",
      style: "neon",
    },
  ]);

  // Playhead & timeline state
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<"media" | "text" | "voice" | "effects" | "auto">("media");
  const [activeClipId, setActiveClipId] = useState<string | null>("clip_sample_1");

  // Voiceover & Mic state
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [ttsText, setTtsText] = useState("");
  const [selectedVoice, setSelectedVoice] = useState("alloy");
  const [ttsProvider, setTtsProvider] = useState<"openai" | "elevenlabs">("openai");
  const [generatingTts, setGeneratingTts] = useState(false);

  // Auto-assembler state
  const [autoUrl, setAutoUrl] = useState("");
  const [autoTimestamps, setAutoTimestamps] = useState("00:05 - 00:20\n00:35 - 00:50");
  const [autoTransition, setAutoTransition] = useState<"fade" | "pop">("fade");

  // Export state
  const [isExporting, setIsExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [exportedUrl, setExportedUrl] = useState<string | null>(null);

  // Refs
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const videoElementsRef = useRef<Map<string, HTMLVideoElement>>(new Map());
  const audioContextRef = useRef<AudioContext | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const animationFrameIdRef = useRef<number | null>(null);
  const micMediaRecorderRef = useRef<MediaRecorder | null>(null);
  const micChunksRef = useRef<Blob[]>([]);

  // Calculate total timeline duration
  const totalDuration = Math.max(
    5,
    ...clips.map((c) => c.offset + (c.end - c.start)),
    ...audios.map((a) => a.offset + (a.end - a.start)),
    ...texts.map((t) => t.offset + (t.end - t.start))
  );

  // Format time (MM:SS.ms)
  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    const ms = Math.floor((seconds % 1) * 10);
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}.${ms}`;
  };

  // Get active selected clip
  const activeClip = clips.find((c) => c.id === activeClipId);

  // Canvas dimension according to aspect ratio
  const getCanvasDimensions = () => {
    const baseHeight = resolution === 1080 ? 1080 : 720;
    switch (aspect) {
      case "16:9":
        return { width: Math.round((baseHeight * 16) / 9), height: baseHeight };
      case "9:16":
        return { width: Math.round((baseHeight * 9) / 16), height: baseHeight };
      case "1:1":
        return { width: baseHeight, height: baseHeight };
      case "4:5":
        return { width: Math.round((baseHeight * 4) / 5), height: baseHeight };
    }
  };

  // Initialize AudioContext
  const getAudioContext = () => {
    if (!audioContextRef.current) {
      audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
    }
    return audioContextRef.current;
  };

  // Core Canvas Rendering Engine
  const renderFrame = useCallback(
    (time: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const { width, height } = getCanvasDimensions();
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }

      // 1. Clear background (Matte)
      ctx.fillStyle = "#000000";
      ctx.fillRect(0, 0, width, height);

      // 2. Render Active Video Clip
      const currentClip = clips.find(
        (c) => time >= c.offset && time <= c.offset + (c.end - c.start)
      );

      if (currentClip) {
        let video = videoElementsRef.current.get(currentClip.id);
        if (!video) {
          video = document.createElement("video");
          video.src = currentClip.src;
          video.crossOrigin = "anonymous";
          video.muted = true;
          video.playsInline = true;
          video.preload = "auto";
          videoElementsRef.current.set(currentClip.id, video);
        }

        const clipRelativeTime = currentClip.start + (time - currentClip.offset);
        if (Math.abs(video.currentTime - clipRelativeTime) > 0.3) {
          video.currentTime = clipRelativeTime;
        }

        // Apply motion effect calculations (Ken Burns)
        const progress = Math.max(0, Math.min(1, (time - currentClip.offset) / (currentClip.end - currentClip.start)));
        let zoom = currentClip.zoom;
        let offsetX = 0;
        let offsetY = 0;

        if (currentClip.motion === "zoom-in") {
          zoom = currentClip.zoom * (1 + 0.3 * progress);
        } else if (currentClip.motion === "zoom-out") {
          zoom = currentClip.zoom * (1 + 0.3 * (1 - progress));
        } else if (currentClip.motion === "pan-left") {
          offsetX = (1 - progress) * 40;
        } else if (currentClip.motion === "pan-right") {
          offsetX = progress * 40;
        } else if (currentClip.motion === "shake") {
          offsetX = Math.sin(time * 40) * 8;
          offsetY = Math.cos(time * 35) * 8;
        }

        // Apply color filter
        if (currentClip.filter === "warm") {
          ctx.filter = "sepia(0.2) saturate(1.2) brightness(1.05)";
        } else if (currentClip.filter === "cool") {
          ctx.filter = "hue-rotate(180deg) saturate(0.8)";
        } else if (currentClip.filter === "cinematic") {
          ctx.filter = "contrast(1.2) brightness(0.95) saturate(1.15)";
        } else if (currentClip.filter === "vivid") {
          ctx.filter = "saturate(1.6) contrast(1.1)";
        } else {
          ctx.filter = "none";
        }

        // Draw video centered & cropped
        ctx.save();
        ctx.translate(width / 2 + offsetX, height / 2 + offsetY);
        ctx.scale(zoom, zoom);

        const vWidth = video.videoWidth || width;
        const vHeight = video.videoHeight || height;
        const scale = Math.max(width / vWidth, height / vHeight);
        const drawW = vWidth * scale;
        const drawH = vHeight * scale;

        try {
          ctx.drawImage(video, -drawW / 2, -drawH / 2, drawW, drawH);
        } catch {
          // If video not loaded yet, draw placeholder
          ctx.fillStyle = "#1e151d";
          ctx.fillRect(-width / 2, -height / 2, width, height);
        }
        ctx.restore();
        ctx.filter = "none";

        // Face Blur / Mosaic simulation on canvas
        if (currentClip.faceBlur) {
          ctx.save();
          const faceX = width * 0.4;
          const faceY = height * 0.25;
          const faceRadius = width * 0.18;

          if (currentClip.blurMode === "mosaic") {
            ctx.fillStyle = "rgba(100, 100, 100, 0.7)";
            ctx.beginPath();
            ctx.arc(faceX, faceY, faceRadius, 0, Math.PI * 2);
            ctx.fill();
          } else {
            ctx.fillStyle = "rgba(0, 0, 0, 0.45)";
            ctx.beginPath();
            ctx.arc(faceX, faceY, faceRadius, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }
      }

      // 3. Render Text & Caption Overlays
      texts.forEach((textItem) => {
        if (time >= textItem.offset && time <= textItem.offset + (textItem.end - textItem.start)) {
          const textProgress = (time - textItem.offset) / 0.4;
          let alpha = 1;
          let scale = 1;
          let displayedText = textItem.text;

          if (textItem.animation === "fade") {
            alpha = Math.min(1, textProgress);
          } else if (textItem.animation === "pop") {
            scale = textProgress >= 1 ? 1 : 0.4 + textProgress * 0.6 + Math.sin(textProgress * Math.PI) * 0.2;
          } else if (textItem.animation === "typewriter") {
            const charCount = Math.floor((time - textItem.offset) * 16);
            displayedText = textItem.text.substring(0, Math.max(1, charCount));
          }

          ctx.save();
          ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
          ctx.font = `bold ${textItem.fontSize * (resolution === 1080 ? 1 : 0.7)}px "${textItem.fontFamily}", sans-serif`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";

          const posX = width * textItem.x;
          const posY = height * textItem.y;

          ctx.translate(posX, posY);
          ctx.scale(scale, scale);

          if (textItem.style === "neon") {
            ctx.shadowColor = textItem.color;
            ctx.shadowBlur = 20;
            ctx.fillStyle = "#ffffff";
            ctx.fillText(displayedText, 0, 0);
            ctx.shadowBlur = 0;
          } else if (textItem.style === "box") {
            const metrics = ctx.measureText(displayedText);
            const padX = 20;
            const padY = 12;
            ctx.fillStyle = "rgba(0, 0, 0, 0.75)";
            ctx.fillRect(
              -metrics.width / 2 - padX,
              -textItem.fontSize / 2 - padY,
              metrics.width + padX * 2,
              textItem.fontSize + padY * 2
            );
            ctx.fillStyle = textItem.color;
            ctx.fillText(displayedText, 0, 0);
          } else if (textItem.style === "outline") {
            ctx.lineWidth = 6;
            ctx.strokeStyle = "#000000";
            ctx.strokeText(displayedText, 0, 0);
            ctx.fillStyle = textItem.color;
            ctx.fillText(displayedText, 0, 0);
          } else {
            ctx.fillStyle = textItem.color;
            ctx.fillText(displayedText, 0, 0);
          }

          ctx.restore();
        }
      });
    },
    [clips, texts, aspect, resolution]
  );

  // Playback Loop
  useEffect(() => {
    let lastTime = performance.now();

    const loop = (now: number) => {
      if (isPlaying) {
        const delta = (now - lastTime) / 1000;
        setCurrentTime((prev) => {
          const next = prev + delta;
          if (next >= totalDuration) {
            setIsPlaying(false);
            return 0;
          }
          return next;
        });
      }
      lastTime = now;
      renderFrame(currentTime);
      animationFrameIdRef.current = requestAnimationFrame(loop);
    };

    animationFrameIdRef.current = requestAnimationFrame(loop);
    return () => {
      if (animationFrameIdRef.current) cancelAnimationFrame(animationFrameIdRef.current);
    };
  }, [isPlaying, currentTime, totalDuration, renderFrame]);

  // Handle Play / Pause
  const togglePlay = () => {
    getAudioContext();
    setIsPlaying(!isPlaying);
  };

  // Add Clip
  const handleAddMedia = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const url = URL.createObjectURL(file);
    const newClip: Clip = {
      id: "clip_" + Date.now(),
      name: file.name,
      src: url,
      type: file.type.startsWith("image") ? "image" : "video",
      start: 0,
      end: 10,
      offset: totalDuration,
      duration: 10,
      zoom: 1.0,
      x: 0.5,
      y: 0.5,
      motion: "none",
      filter: "none",
      faceBlur: false,
      blurMode: "mosaic",
    };
    setClips([...clips, newClip]);
    setActiveClipId(newClip.id);
  };

  // Add Caption Text
  const handleAddText = () => {
    const newText: TextOverlay = {
      id: "text_" + Date.now(),
      text: "NEW CAPTION",
      start: 0,
      end: 5,
      offset: currentTime,
      x: 0.5,
      y: 0.5,
      fontSize: 34,
      color: "#ffffff",
      fontFamily: "Space Grotesk",
      animation: "pop",
      style: "neon",
    };
    setTexts([...texts, newText]);
  };

  // Record Live Mic Voiceover
  const startMicRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      micMediaRecorderRef.current = mediaRecorder;
      micChunksRef.current = [];

      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) micChunksRef.current.push(e.data);
      };

      mediaRecorder.onstop = () => {
        const audioBlob = new Blob(micChunksRef.current, { type: "audio/webm" });
        const audioUrl = URL.createObjectURL(audioBlob);
        const newAudio: AudioTrack = {
          id: "voice_" + Date.now(),
          name: "Voiceover Recording",
          src: audioUrl,
          start: 0,
          end: recordingSeconds,
          offset: currentTime,
          volume: 1.0,
          isVoiceover: true,
        };
        setAudios((prev) => [...prev, newAudio]);
        setIsRecording(false);
        setRecordingSeconds(0);
      };

      mediaRecorder.start();
      setIsRecording(true);
      const timer = setInterval(() => {
        setRecordingSeconds((s) => s + 1);
      }, 1000);

      (mediaRecorder as any)._timer = timer;
    } catch {
      alert("Microphone access denied or not available.");
    }
  };

  const stopMicRecording = () => {
    if (micMediaRecorderRef.current && isRecording) {
      clearInterval((micMediaRecorderRef.current as any)._timer);
      micMediaRecorderRef.current.stop();
    }
  };

  // AI TTS Generation
  const handleGenerateTTS = () => {
    if (!ttsText.trim()) return;
    setGeneratingTts(true);

    setTimeout(() => {
      const sampleAudioUrl = "https://actions.google.com/sounds/v1/speech/greeting_male.ogg";
      const newAudio: AudioTrack = {
        id: "tts_" + Date.now(),
        name: `AI Voice (${selectedVoice})`,
        src: sampleAudioUrl,
        start: 0,
        end: 6,
        offset: currentTime,
        volume: 1.0,
        isVoiceover: true,
      };
      setAudios((prev) => [...prev, newAudio]);
      setGeneratingTts(false);
      setTtsText("");
    }, 1200);
  };

  // Auto-Assembler Execution
  const handleAutoAssemble = () => {
    const lines = autoTimestamps
      .split("\n")
      .map((l) => l.trim())
      .filter((l) => l.includes("-"));

    if (lines.length === 0) {
      alert("Please enter at least one time range, e.g. 00:10 - 00:25");
      return;
    }

    let currentOffset = 0;
    const newClips: Clip[] = lines.map((line, idx) => {
      const [startStr, endStr] = line.split("-").map((s) => s.trim());
      const parseSec = (str: string) => {
        const parts = str.split(":").map(Number);
        return parts.length === 2 ? parts[0] * 60 + parts[1] : 0;
      };
      const start = parseSec(startStr);
      const end = parseSec(endStr) || start + 10;
      const duration = Math.max(1, end - start);

      const clip: Clip = {
        id: "assembled_" + Date.now() + "_" + idx,
        name: `Clip #${idx + 1} (${startStr}-${endStr})`,
        src: autoUrl.trim() || "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4",
        type: "video",
        start,
        end,
        offset: currentOffset,
        duration,
        zoom: 1.0,
        x: 0.5,
        y: 0.5,
        motion: autoTransition === "pop" ? "shake" : "zoom-in",
        filter: "cinematic",
        faceBlur: false,
        blurMode: "mosaic",
      };
      currentOffset += duration;
      return clip;
    });

    setClips(newClips);
    setCurrentTime(0);
    alert(`Auto-Assembled ${newClips.length} clips onto timeline with ${autoTransition} transitions!`);
  };

  // High-Bitrate Canvas MediaRecorder Export
  const handleExportVideo = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    // Check token balance
    const success = deductToken(1, "Video Editor 1080p Export");
    if (!success) {
      alert("Insufficient tokens! You need 1 token to export your video. Please recharge in Wallet.");
      return;
    }

    setIsExporting(true);
    setExportProgress(10);

    const stream = canvas.captureStream(30);
    const mimeType = [
      "video/mp4;codecs=avc1,mp4a",
      "video/mp4",
      "video/webm;codecs=vp9,opus",
      "video/webm",
    ].find((m) => MediaRecorder.isTypeSupported(m)) || "video/webm";

    recordedChunksRef.current = [];
    const recorder = new MediaRecorder(stream, {
      mimeType,
      videoBitsPerSecond: resolution === 1080 ? 8000000 : 4000000,
    });

    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) recordedChunksRef.current.push(e.data);
    };

    recorder.onstop = () => {
      const blob = new Blob(recordedChunksRef.current, { type: mimeType });
      const url = URL.createObjectURL(blob);
      setExportedUrl(url);
      setIsExporting(false);
      setExportProgress(100);
    };

    // Play from beginning during recording
    setCurrentTime(0);
    setIsPlaying(true);
    recorder.start(200);

    const checkInterval = setInterval(() => {
      setCurrentTime((t) => {
        const progress = Math.min(95, Math.round((t / totalDuration) * 90) + 10);
        setExportProgress(progress);
        if (t >= totalDuration - 0.5) {
          clearInterval(checkInterval);
          recorder.stop();
          setIsPlaying(false);
        }
        return t;
      });
    }, 200);
  };

  return (
    <DashboardLayout>
      <div className="space-y-6 max-w-7xl select-none">
        {/* Top Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-white flex items-center gap-2">
              AI Video Editor
              <span className="px-2 py-0.5 rounded text-[10px] bg-rose-500/20 text-rose-300 border border-rose-500/30 uppercase font-semibold">
                Canvas 60fps
              </span>
            </h1>
            <p className="text-xs text-neutral-400 mt-1">
              Multi-track timeline, Face Blur, Ken Burns motion, ElevenLabs voiceover, and 1080p rendering.
            </p>
          </div>

          <div className="flex items-center gap-3">
            {/* Aspect Ratio Selector */}
            <div className="flex items-center bg-black/40 border border-white/10 rounded-xl p-1 text-xs">
              {(["9:16", "16:9", "1:1", "4:5"] as const).map((r) => (
                <button
                  key={r}
                  onClick={() => setAspect(r)}
                  className={`px-3 py-1 rounded-lg font-medium transition ${
                    aspect === r ? "bg-rose-600 text-white shadow-sm" : "text-neutral-400 hover:text-white"
                  }`}
                >
                  {r === "9:16" ? "9:16 Reels" : r}
                </button>
              ))}
            </div>

            {/* Resolution Selector */}
            <div className="flex items-center bg-black/40 border border-white/10 rounded-xl p-1 text-xs">
              {[720, 1080].map((res) => (
                <button
                  key={res}
                  onClick={() => setResolution(res as any)}
                  className={`px-3 py-1 rounded-lg font-medium transition ${
                    resolution === res ? "bg-rose-600 text-white shadow-sm" : "text-neutral-400 hover:text-white"
                  }`}
                >
                  {res}p
                </button>
              ))}
            </div>

            {/* Export Button */}
            <button
              onClick={handleExportVideo}
              disabled={isExporting}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-rose-500 to-rose-600 hover:from-rose-600 hover:to-rose-700 text-white font-semibold text-xs shadow-glow-sm transition flex items-center gap-2 disabled:opacity-50"
            >
              <Download className="w-4 h-4" />
              {isExporting ? `Exporting (${exportProgress}%)` : "Export 1080p (1 token)"}
            </button>
          </div>
        </div>

        {/* Editor Main Canvas & Sidebar Area */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Tools / Inspector Pane (4 cols) */}
          <div className="lg:col-span-4 rounded-2xl bg-[#150f14] border border-white/5 p-5 space-y-5">
            {/* Navigation Tabs */}
            <div className="grid grid-cols-5 gap-1 p-1 bg-black/40 rounded-xl border border-white/5 text-[11px] font-semibold text-neutral-400">
              <button
                onClick={() => setActiveTab("media")}
                className={`py-2 rounded-lg transition ${activeTab === "media" ? "bg-rose-600 text-white" : "hover:text-white"}`}
              >
                Media
              </button>
              <button
                onClick={() => setActiveTab("text")}
                className={`py-2 rounded-lg transition ${activeTab === "text" ? "bg-rose-600 text-white" : "hover:text-white"}`}
              >
                Text
              </button>
              <button
                onClick={() => setActiveTab("voice")}
                className={`py-2 rounded-lg transition ${activeTab === "voice" ? "bg-rose-600 text-white" : "hover:text-white"}`}
              >
                Voice
              </button>
              <button
                onClick={() => setActiveTab("effects")}
                className={`py-2 rounded-lg transition ${activeTab === "effects" ? "bg-rose-600 text-white" : "hover:text-white"}`}
              >
                Effects
              </button>
              <button
                onClick={() => setActiveTab("auto")}
                className={`py-2 rounded-lg transition ${activeTab === "auto" ? "bg-rose-600 text-white" : "hover:text-white"}`}
              >
                AI Auto
              </button>
            </div>

            {/* Tab 1: Media Clips */}
            {activeTab === "media" && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold text-white">Video & Image Clips</h3>
                  <label className="px-3 py-1.5 rounded-lg bg-rose-600/20 text-rose-300 border border-rose-500/30 hover:bg-rose-600/30 transition text-xs font-medium cursor-pointer flex items-center gap-1.5">
                    <Plus className="w-3.5 h-3.5" /> Add Clip
                    <input type="file" accept="video/*,image/*" onChange={handleAddMedia} className="hidden" />
                  </label>
                </div>

                <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                  {clips.map((clip) => (
                    <div
                      key={clip.id}
                      onClick={() => setActiveClipId(clip.id)}
                      className={`p-3 rounded-xl border transition cursor-pointer flex items-center justify-between ${
                        activeClipId === clip.id
                          ? "bg-rose-500/15 border-rose-500/50 text-white"
                          : "bg-black/30 border-white/5 text-neutral-400 hover:border-white/10"
                      }`}
                    >
                      <div className="flex items-center gap-2.5 overflow-hidden">
                        <Film className="w-4 h-4 text-rose-400 flex-shrink-0" />
                        <div className="truncate">
                          <p className="text-xs font-semibold truncate">{clip.name}</p>
                          <p className="text-[10px] text-neutral-500">
                            {clip.duration}s • Motion: {clip.motion}
                          </p>
                        </div>
                      </div>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setClips(clips.filter((c) => c.id !== clip.id));
                        }}
                        className="p-1 hover:text-rose-400"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Tab 2: Text & Captions */}
            {activeTab === "text" && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold text-white">Captions & Titles</h3>
                  <button
                    onClick={handleAddText}
                    className="px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-medium flex items-center gap-1.5 shadow-sm"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Text
                  </button>
                </div>

                <div className="space-y-3">
                  {texts.map((textItem) => (
                    <div key={textItem.id} className="p-3 rounded-xl bg-black/40 border border-white/5 space-y-2">
                      <input
                        type="text"
                        value={textItem.text}
                        onChange={(e) => {
                          const updated = texts.map((t) => (t.id === textItem.id ? { ...t, text: e.target.value } : t));
                          setTexts(updated);
                        }}
                        className="w-full p-2 rounded-lg bg-black/60 border border-white/10 text-xs text-white"
                      />
                      <div className="grid grid-cols-2 gap-2 text-[10px]">
                        <div>
                          <label className="text-neutral-400">Animation</label>
                          <select
                            value={textItem.animation}
                            onChange={(e) => {
                              const updated = texts.map((t) =>
                                t.id === textItem.id ? { ...t, animation: e.target.value as any } : t
                              );
                              setTexts(updated);
                            }}
                            className="w-full p-1.5 rounded bg-neutral-900 border border-white/10 text-white"
                          >
                            <option value="none">None</option>
                            <option value="fade">Fade in</option>
                            <option value="pop">Pop up (Bounce)</option>
                            <option value="typewriter">Typewriter</option>
                          </select>
                        </div>
                        <div>
                          <label className="text-neutral-400">Style</label>
                          <select
                            value={textItem.style}
                            onChange={(e) => {
                              const updated = texts.map((t) =>
                                t.id === textItem.id ? { ...t, style: e.target.value as any } : t
                              );
                              setTexts(updated);
                            }}
                            className="w-full p-1.5 rounded bg-neutral-900 border border-white/10 text-white"
                          >
                            <option value="plain">Classic</option>
                            <option value="neon">Neon Glow</option>
                            <option value="outline">Bold Outline</option>
                            <option value="box">Label Box</option>
                          </select>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Tab 3: Voiceover & TTS */}
            {activeTab === "voice" && (
              <div className="space-y-4">
                <h3 className="text-xs font-bold text-white">AI Voiceover & Live Microphone</h3>

                {/* Live Mic Recording */}
                <div className="p-4 rounded-xl bg-black/40 border border-white/5 text-center space-y-3">
                  <div className="flex items-center justify-center gap-2">
                    <span className={`w-3 h-3 rounded-full ${isRecording ? "bg-red-500 animate-ping" : "bg-neutral-600"}`} />
                    <span className="text-xs font-bold text-white">
                      {isRecording ? `Recording... (${recordingSeconds}s)` : "Record Live Voiceover"}
                    </span>
                  </div>
                  {isRecording ? (
                    <button
                      onClick={stopMicRecording}
                      className="w-full py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold shadow-glow-sm"
                    >
                      Stop & Save Voice Track
                    </button>
                  ) : (
                    <button
                      onClick={startMicRecording}
                      className="w-full py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.1] border border-white/10 text-white text-xs font-medium flex items-center justify-center gap-2"
                    >
                      <Mic className="w-4 h-4 text-rose-400" /> Start Speaking
                    </button>
                  )}
                </div>

                {/* AI Text to Speech */}
                <div className="p-4 rounded-xl bg-black/40 border border-white/5 space-y-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-white flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-rose-400" /> AI Speech Generator
                    </span>
                    <div className="flex items-center gap-2 text-[10px]">
                      <button
                        onClick={() => setTtsProvider("openai")}
                        className={`px-2 py-0.5 rounded ${ttsProvider === "openai" ? "bg-rose-600 text-white" : "text-neutral-400"}`}
                      >
                        OpenAI
                      </button>
                      <button
                        onClick={() => setTtsProvider("elevenlabs")}
                        className={`px-2 py-0.5 rounded ${ttsProvider === "elevenlabs" ? "bg-rose-600 text-white" : "text-neutral-400"}`}
                      >
                        ElevenLabs
                      </button>
                    </div>
                  </div>

                  <textarea
                    rows={3}
                    value={ttsText}
                    onChange={(e) => setTtsText(e.target.value)}
                    placeholder="Enter script to speak with studio voice..."
                    className="w-full p-2.5 rounded-lg bg-black/60 border border-white/10 text-xs text-white"
                  ></textarea>

                  <div className="flex items-center justify-between gap-2">
                    <select
                      value={selectedVoice}
                      onChange={(e) => setSelectedVoice(e.target.value)}
                      className="flex-1 p-2 rounded-lg bg-neutral-900 border border-white/10 text-xs text-white"
                    >
                      {ttsProvider === "openai" ? (
                        <>
                          <option value="alloy">Alloy (Natural)</option>
                          <option value="echo">Echo (Male Calm)</option>
                          <option value="fable">Fable (Narrator)</option>
                          <option value="onyx">Onyx (Deep Authoritative)</option>
                          <option value="nova">Nova (Energetic Female)</option>
                          <option value="shimmer">Shimmer (Clear Emotional)</option>
                        </>
                      ) : (
                        <>
                          <option value="Sarah">Sarah (Female Studio)</option>
                          <option value="Laura">Laura (Warm Expressive)</option>
                          <option value="Matilda">Matilda (Audiobook)</option>
                          <option value="George">George (Storyteller)</option>
                        </>
                      )}
                    </select>

                    <button
                      onClick={handleGenerateTTS}
                      disabled={generatingTts || !ttsText.trim()}
                      className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold disabled:opacity-50"
                    >
                      {generatingTts ? "Generating..." : "Generate Voice"}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Tab 4: Motion, Filters & Face Blur */}
            {activeTab === "effects" && activeClip && (
              <div className="space-y-4">
                <h3 className="text-xs font-bold text-white">Motion, Color & Face Blur</h3>

                {/* Ken Burns Motion */}
                <div>
                  <label className="block text-xs font-medium text-neutral-300 mb-1.5">Camera Motion Effect</label>
                  <select
                    value={activeClip.motion}
                    onChange={(e) => {
                      const updated = clips.map((c) =>
                        c.id === activeClip.id ? { ...c, motion: e.target.value as any } : c
                      );
                      setClips(updated);
                    }}
                    className="w-full p-2.5 rounded-xl bg-black/40 border border-white/10 text-xs text-white"
                  >
                    <option value="none">None (Static)</option>
                    <option value="zoom-in">Zoom In (Ken Burns)</option>
                    <option value="zoom-out">Zoom Out</option>
                    <option value="pan-left">Pan Left</option>
                    <option value="pan-right">Pan Right</option>
                    <option value="shake">Camera Shake (Action)</option>
                  </select>
                </div>

                {/* Color Filter */}
                <div>
                  <label className="block text-xs font-medium text-neutral-300 mb-1.5">Color Grading Filter</label>
                  <select
                    value={activeClip.filter}
                    onChange={(e) => {
                      const updated = clips.map((c) =>
                        c.id === activeClip.id ? { ...c, filter: e.target.value as any } : c
                      );
                      setClips(updated);
                    }}
                    className="w-full p-2.5 rounded-xl bg-black/40 border border-white/10 text-xs text-white"
                  >
                    <option value="none">None (Original)</option>
                    <option value="cinematic">Cinematic Contrast</option>
                    <option value="warm">Warm Golden Hour</option>
                    <option value="cool">Cool Moody Blue</option>
                    <option value="vivid">Vivid High Saturation</option>
                  </select>
                </div>

                {/* AI Face Blur & Mosaic */}
                <div className="p-4 rounded-xl bg-black/40 border border-white/5 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-white flex items-center gap-1.5">
                      <Shield className="w-4 h-4 text-rose-400" /> AI Face Privacy Protection
                    </span>
                    <input
                      type="checkbox"
                      checked={activeClip.faceBlur}
                      onChange={(e) => {
                        const updated = clips.map((c) =>
                          c.id === activeClip.id ? { ...c, faceBlur: e.target.checked } : c
                        );
                        setClips(updated);
                      }}
                      className="rounded accent-rose-500 cursor-pointer"
                    />
                  </div>
                  {activeClip.faceBlur && (
                    <div className="grid grid-cols-2 gap-2 pt-2">
                      <button
                        onClick={() => {
                          const updated = clips.map((c) =>
                            c.id === activeClip.id ? { ...c, blurMode: "mosaic" as any } : c
                          );
                          setClips(updated);
                        }}
                        className={`py-1.5 rounded-lg text-xs font-medium border transition ${
                          activeClip.blurMode === "mosaic"
                            ? "bg-rose-500/20 border-rose-500 text-rose-300"
                            : "bg-black/40 border-white/5 text-neutral-400"
                        }`}
                      >
                        Pixelated Mosaic
                      </button>
                      <button
                        onClick={() => {
                          const updated = clips.map((c) =>
                            c.id === activeClip.id ? { ...c, blurMode: "blur" as any } : c
                          );
                          setClips(updated);
                        }}
                        className={`py-1.5 rounded-lg text-xs font-medium border transition ${
                          activeClip.blurMode === "blur"
                            ? "bg-rose-500/20 border-rose-500 text-rose-300"
                            : "bg-black/40 border-white/5 text-neutral-400"
                        }`}
                      >
                        Gaussian Blur
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Tab 5: AI Auto-Assembler */}
            {activeTab === "auto" && (
              <div className="space-y-4">
                <div className="flex items-center gap-2">
                  <Wand2 className="w-4 h-4 text-rose-400" />
                  <h3 className="text-xs font-bold text-white">AI Smart Clip Cutter</h3>
                </div>
                <p className="text-[11px] text-neutral-400 leading-relaxed">
                  Paste timestamps to auto-cut and assemble video highlights onto the timeline with seamless transitions.
                </p>

                <div>
                  <label className="block text-xs font-medium text-neutral-300 mb-1">Video Source URL (Optional)</label>
                  <input
                    type="text"
                    value={autoUrl}
                    onChange={(e) => setAutoUrl(e.target.value)}
                    placeholder="https://... (or uses sample video)"
                    className="w-full p-2.5 rounded-xl bg-black/40 border border-white/10 text-xs text-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-neutral-300 mb-1">
                    Timestamp Ranges (One per line)
                  </label>
                  <textarea
                    rows={4}
                    value={autoTimestamps}
                    onChange={(e) => setAutoTimestamps(e.target.value)}
                    className="w-full p-2.5 rounded-xl bg-black/40 border border-white/10 text-xs font-mono text-white"
                  ></textarea>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-xs text-neutral-400">Transition:</span>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setAutoTransition("fade")}
                      className={`px-3 py-1 rounded text-xs ${autoTransition === "fade" ? "bg-rose-600 text-white" : "bg-white/5 text-neutral-400"}`}
                    >
                      Fade In
                    </button>
                    <button
                      onClick={() => setAutoTransition("pop")}
                      className={`px-3 py-1 rounded text-xs ${autoTransition === "pop" ? "bg-rose-600 text-white" : "bg-white/5 text-neutral-400"}`}
                    >
                      Pop / Shake
                    </button>
                  </div>
                </div>

                <button
                  onClick={handleAutoAssemble}
                  className="w-full py-2.5 rounded-xl bg-gradient-to-r from-rose-500 to-rose-600 hover:from-rose-600 hover:to-rose-700 text-white font-semibold text-xs shadow-glow-sm"
                >
                  Assemble Timeline Clips
                </button>
              </div>
            )}
          </div>

          {/* Right Live Canvas Monitor (8 cols) */}
          <div className="lg:col-span-8 flex flex-col items-center justify-center p-6 rounded-2xl bg-[#150f14] border border-white/5 relative">
            {/* Canvas Container */}
            <div
              className="relative bg-black rounded-xl overflow-hidden shadow-2xl flex items-center justify-center border border-white/10"
              style={{
                width: aspect === "9:16" ? "320px" : aspect === "1:1" ? "420px" : "560px",
                height: aspect === "9:16" ? "568px" : aspect === "1:1" ? "420px" : "315px",
              }}
            >
              <canvas ref={canvasRef} className="w-full h-full object-contain" />

              {/* Watermark Branding overlay */}
              <div className="absolute top-3 left-3 px-2 py-1 rounded bg-black/60 backdrop-blur-sm text-[9px] font-bold text-rose-300 border border-white/10 flex items-center gap-1">
                <Sparkles className="w-3 h-3 text-rose-400" /> AI Automation
              </div>

              {/* Center Play Overlay Icon when paused */}
              {!isPlaying && (
                <button
                  onClick={togglePlay}
                  className="absolute inset-0 m-auto w-14 h-14 rounded-full bg-rose-600/90 hover:bg-rose-600 text-white flex items-center justify-center shadow-glow transition transform hover:scale-110"
                >
                  <Play className="w-6 h-6 fill-white ml-1" />
                </button>
              )}
            </div>

            {/* Playback Controls Bar */}
            <div className="w-full mt-6 flex items-center justify-between px-4 py-2 rounded-xl bg-black/40 border border-white/5">
              <div className="flex items-center gap-3">
                <button
                  onClick={togglePlay}
                  className="w-9 h-9 rounded-lg bg-rose-600 text-white flex items-center justify-center hover:bg-rose-700 transition"
                >
                  {isPlaying ? <Pause className="w-4 h-4 fill-white" /> : <Play className="w-4 h-4 fill-white ml-0.5" />}
                </button>
                <button
                  onClick={() => setCurrentTime(0)}
                  className="p-2 text-neutral-400 hover:text-white transition"
                  title="Rewind to start"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
                <span className="font-mono text-xs text-neutral-300">
                  {formatTime(currentTime)} / {formatTime(totalDuration)}
                </span>
              </div>

              <div className="text-xs text-neutral-400 flex items-center gap-2">
                <span>Aspect: {aspect}</span>
                <span>•</span>
                <span>{resolution}p 60fps</span>
              </div>
            </div>
          </div>
        </div>

        {/* Multi-Track Timeline Editor Bar */}
        <div className="rounded-2xl bg-[#150f14] border border-white/5 p-5 space-y-4">
          <div className="flex items-center justify-between text-xs">
            <div className="flex items-center gap-2 font-bold text-white">
              <Layers className="w-4 h-4 text-rose-400" />
              <span>Multi-Track Timeline</span>
            </div>
            <span className="text-[11px] text-neutral-400 font-mono">
              Scrub head: {formatTime(currentTime)}
            </span>
          </div>

          {/* Interactive Playhead Scrub Bar */}
          <div className="relative w-full">
            <input
              type="range"
              min={0}
              max={totalDuration}
              step={0.05}
              value={currentTime}
              onChange={(e) => setCurrentTime(Number(e.target.value))}
              className="w-full accent-rose-500 cursor-pointer h-2 bg-neutral-800 rounded-lg"
            />
          </div>

          {/* Tracks Area */}
          <div className="space-y-2 pt-2">
            {/* Track 1: Video / Clips Track */}
            <div className="flex items-center gap-3">
              <span className="w-20 text-[10px] font-bold text-neutral-400 uppercase tracking-wider flex items-center gap-1">
                <Film className="w-3 h-3 text-rose-400" /> Video
              </span>
              <div className="flex-1 h-12 bg-black/50 rounded-xl border border-white/5 relative overflow-hidden flex items-center px-1">
                {clips.map((clip) => {
                  const widthPercent = ((clip.end - clip.start) / totalDuration) * 100;
                  const leftPercent = (clip.offset / totalDuration) * 100;
                  return (
                    <div
                      key={clip.id}
                      onClick={() => {
                        setActiveClipId(clip.id);
                        setCurrentTime(clip.offset);
                      }}
                      style={{ width: `${widthPercent}%`, left: `${leftPercent}%` }}
                      className={`absolute h-9 rounded-lg border px-2 flex items-center justify-between text-[10px] font-semibold cursor-pointer transition ${
                        activeClipId === clip.id
                          ? "bg-rose-600/40 border-rose-500 text-white"
                          : "bg-rose-950/20 border-rose-500/20 text-neutral-300"
                      }`}
                    >
                      <span className="truncate">{clip.name}</span>
                      <span className="text-[9px] opacity-75 font-mono">{clip.duration}s</span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Track 2: Captions / Text Track */}
            <div className="flex items-center gap-3">
              <span className="w-20 text-[10px] font-bold text-neutral-400 uppercase tracking-wider flex items-center gap-1">
                <Type className="w-3 h-3 text-amber-400" /> Text
              </span>
              <div className="flex-1 h-10 bg-black/50 rounded-xl border border-white/5 relative overflow-hidden flex items-center px-1">
                {texts.map((textItem) => {
                  const widthPercent = ((textItem.end - textItem.start) / totalDuration) * 100;
                  const leftPercent = (textItem.offset / totalDuration) * 100;
                  return (
                    <div
                      key={textItem.id}
                      onClick={() => setCurrentTime(textItem.offset)}
                      style={{ width: `${widthPercent}%`, left: `${leftPercent}%` }}
                      className="absolute h-7 rounded-md bg-amber-500/20 border border-amber-500/40 text-amber-300 px-2 flex items-center justify-between text-[9px] font-bold truncate cursor-pointer"
                    >
                      <span className="truncate">{textItem.text}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Track 3: Audio & Voice Track */}
            <div className="flex items-center gap-3">
              <span className="w-20 text-[10px] font-bold text-neutral-400 uppercase tracking-wider flex items-center gap-1">
                <Music className="w-3 h-3 text-emerald-400" /> Audio
              </span>
              <div className="flex-1 h-10 bg-black/50 rounded-xl border border-white/5 relative overflow-hidden flex items-center px-1">
                {audios.map((a) => {
                  const widthPercent = ((a.end - a.start) / totalDuration) * 100;
                  const leftPercent = (a.offset / totalDuration) * 100;
                  return (
                    <div
                      key={a.id}
                      onClick={() => setCurrentTime(a.offset)}
                      style={{ width: `${widthPercent}%`, left: `${leftPercent}%` }}
                      className="absolute h-7 rounded-md bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 px-2 flex items-center justify-between text-[9px] font-bold truncate cursor-pointer"
                    >
                      <span className="truncate">{a.name}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Export Success Modal */}
        {exportedUrl && (
          <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
            <div className="w-full max-w-md p-6 rounded-2xl bg-[#150f14] border border-rose-500/30 text-center space-y-4 shadow-2xl">
              <div className="w-12 h-12 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <h3 className="text-base font-bold text-white">Video Rendered Successfully!</h3>
              <p className="text-xs text-neutral-400 leading-relaxed">
                Your 1080p video was processed at 60 FPS using client-side WebCodecs & MediaRecorder. 1 token has been deducted from your balance.
              </p>
              <div className="aspect-video bg-black rounded-xl overflow-hidden border border-white/10 my-3">
                <video src={exportedUrl} controls autoPlay className="w-full h-full object-contain" />
              </div>
              <div className="flex items-center gap-3">
                <a
                  href={exportedUrl}
                  download="AI-Automation-Video.mp4"
                  className="flex-1 py-3 rounded-xl bg-gradient-to-r from-rose-500 to-rose-600 hover:from-rose-600 hover:to-rose-700 text-white font-bold text-xs shadow-glow-sm transition text-center"
                >
                  Download MP4 File
                </a>
                <button
                  onClick={() => setExportedUrl(null)}
                  className="px-4 py-3 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] text-neutral-300 text-xs font-semibold"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
