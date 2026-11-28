"use client";

import { useState } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { getAppState, saveAppState, deductToken } from "@/lib/store";
import {
  Download,
  Link2,
  Film,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  FolderDown,
  Layers,
} from "lucide-react";

export default function DownloaderPage() {
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [downloadedItem, setDownloadedItem] = useState<{
    title: string;
    thumbnail: string;
    videoUrl: string;
    platform: string;
    duration: string;
  } | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const handleFetchVideo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!url.trim()) return;

    setLoading(true);
    setDownloadedItem(null);
    setMessage(null);

    try {
      const res = await fetch("/api/download/video", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: url.trim() }),
      });
      const data = await res.json();
      if (!res.ok || !data?.downloadUrl) {
        throw new Error(data?.error || "Failed to fetch video stream");
      }
      setDownloadedItem({
        title: data.title || "Viral High Engagement Reel",
        thumbnail: data.thumbnail || "",
        videoUrl: data.downloadUrl,
        platform: data.platform || "Video",
        duration: `00:${String(data.duration || 32).padStart(2, "0")}`,
      });
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Failed to fetch video");
    } finally {
      setLoading(false);
    }
  };

  const handleSaveToMediaLibrary = () => {
    if (!downloadedItem) return;

    const success = deductToken(1, "Downloaded video to Media Library");
    if (!success) {
      alert("Insufficient tokens! Please recharge your wallet.");
      return;
    }

    const state = getAppState();
    state.mediaFiles.unshift({
      id: "downloaded_" + Date.now(),
      name: downloadedItem.title + ".mp4",
      storage_path: `downloads/${downloadedItem.title}.mp4`,
      url: downloadedItem.videoUrl,
      size: 15 * 1024 * 1024,
      mime_type: "video/mp4",
      duration: 32,
      created_at: new Date().toLocaleDateString(),
    });
    saveAppState(state);
    setMessage("Video saved to Media Library successfully! 1 token used.");
  };

  return (
    <DashboardLayout>
      <div className="space-y-8 max-w-4xl">
        {/* Header */}
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            Video Downloader & Bulk Fetcher
          </h1>
          <p className="text-xs text-neutral-400 mt-1">
            Download watermark-free public videos from TikTok, Instagram, YouTube, and Facebook Reels directly into your Media Library.
          </p>
        </div>

        {message && (
          <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
            <span>{message}</span>
          </div>
        )}

        {/* Input Form */}
        <div className="p-6 rounded-2xl bg-[#150f14] border border-white/5 space-y-4">
          <h2 className="text-sm font-bold text-white">Paste Video or Channel Link</h2>

          <form onSubmit={handleFetchVideo} className="space-y-4">
            <div className="relative">
              <Link2 className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                required
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://www.tiktok.com/@... or https://youtube.com/shorts/..."
                className="w-full pl-10 pr-4 py-3 rounded-xl bg-black/40 border border-white/10 text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-rose-500 transition"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-rose-500 to-rose-600 hover:from-rose-600 hover:to-rose-700 text-white font-semibold text-xs shadow-glow-sm transition flex items-center gap-2 disabled:opacity-50"
            >
              <Download className="w-4 h-4" />
              {loading ? "Fetching Video Data..." : "Fetch Video Stream"}
            </button>
          </form>
        </div>

        {/* Downloaded Video Preview Card */}
        {downloadedItem && (
          <div className="p-6 rounded-2xl bg-[#150f14] border border-white/5 space-y-4">
            <div className="flex flex-col md:flex-row gap-6 items-center">
              <div className="w-full md:w-56 aspect-[9/16] rounded-xl overflow-hidden bg-black border border-white/10 relative">
                <video src={downloadedItem.videoUrl} controls className="w-full h-full object-cover" />
                <span className="absolute top-2 left-2 px-2 py-0.5 rounded text-[10px] bg-rose-600 text-white font-bold">
                  {downloadedItem.platform}
                </span>
              </div>

              <div className="flex-1 space-y-3">
                <h3 className="text-base font-bold text-white">{downloadedItem.title}</h3>
                <p className="text-xs text-neutral-400">Duration: {downloadedItem.duration} • MP4 1080p Original</p>

                <div className="flex flex-wrap items-center gap-3 pt-3">
                  <button
                    onClick={handleSaveToMediaLibrary}
                    className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-rose-500 to-rose-600 hover:from-rose-600 hover:to-rose-700 text-white font-semibold text-xs shadow-glow-sm transition flex items-center gap-2"
                  >
                    <FolderDown className="w-4 h-4" />
                    Save to Media Library (1 token)
                  </button>

                  <a
                    href={downloadedItem.videoUrl}
                    download="Video.mp4"
                    className="px-5 py-2.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-white font-semibold text-xs transition flex items-center gap-2"
                  >
                    <Download className="w-4 h-4" />
                    Direct Download MP4
                  </a>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
