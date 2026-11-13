"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { getAppState } from "@/lib/store";
import {
  ShieldCheck,
  Search,
  CheckCircle2,
  AlertTriangle,
  KeyRound,
  FileVideo,
  Sparkles,
} from "lucide-react";

export default function CopyrightCheckPage() {
  const [videoUrl, setVideoUrl] = useState("");
  const [checking, setChecking] = useState(false);
  const [result, setResult] = useState<{
    status: "clean" | "warning" | "strike";
    score: number;
    matchedSong?: string;
    artist?: string;
    owner?: string;
  } | null>(null);

  const handleRunCheck = (e: React.FormEvent) => {
    e.preventDefault();
    if (!videoUrl.trim()) return;

    setChecking(true);
    setResult(null);

    setTimeout(() => {
      setChecking(false);
      // Simulate Facebook audio match database result
      if (videoUrl.toLowerCase().includes("strike")) {
        setResult({
          status: "strike",
          score: 95,
          matchedSong: "Universal Music Copyright Match",
          artist: "Major Label Audio",
          owner: "UMG / Sony Rights Management",
        });
      } else {
        setResult({
          status: "clean",
          score: 0,
          matchedSong: "No restricted audio detected",
          artist: "Royalty Free / Original",
          owner: "Public Domain / Safe for Facebook Reels Monetization",
        });
      }
    }, 1500);
  };

  return (
    <DashboardLayout>
      <div className="space-y-8 max-w-4xl">
        {/* Header */}
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            Facebook Copyright Check
          </h1>
          <p className="text-xs text-neutral-400 mt-1">
            Pre-scan your video and audio against Meta’s Rights Manager database to avoid copyright strikes and mute penalties before publishing.
          </p>
        </div>

        {/* API Key BYOK Banner */}
        <div className="p-4 rounded-xl bg-[#150f14] border border-white/5 flex items-center justify-between text-xs">
          <div className="flex items-center gap-3">
            <KeyRound className="w-4 h-4 text-rose-400" />
            <span className="text-neutral-300">
              Copyright API Key: <code className="text-white font-mono bg-white/5 px-2 py-0.5 rounded">fc-••••••••</code> (500 free searches/month)
            </span>
          </div>
          <Link href="/app/settings" className="text-rose-400 hover:underline font-semibold">
            Manage key
          </Link>
        </div>

        {/* Checker Form */}
        <div className="p-6 rounded-2xl bg-[#150f14] border border-white/5 space-y-4">
          <h2 className="text-sm font-bold text-white">Scan Video for Copyright Matches</h2>

          <form onSubmit={handleRunCheck} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-neutral-300 mb-1.5">
                Video URL or Media Library File
              </label>
              <div className="relative">
                <FileVideo className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  value={videoUrl}
                  onChange={(e) => setVideoUrl(e.target.value)}
                  placeholder="Paste direct MP4 link or upload to Media Library..."
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-black/40 border border-white/10 text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-rose-500 transition"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={checking}
              className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-rose-500 to-rose-600 hover:from-rose-600 hover:to-rose-700 text-white font-semibold text-xs shadow-glow-sm transition flex items-center gap-2 disabled:opacity-50"
            >
              <Search className="w-4 h-4" />
              {checking ? "Analyzing Audio Fingerprint..." : "Scan Video Fingerprint"}
            </button>
          </form>
        </div>

        {/* Scan Result */}
        {result && (
          <div
            className={`p-6 rounded-2xl border ${
              result.status === "clean"
                ? "bg-emerald-950/20 border-emerald-500/30"
                : "bg-rose-950/20 border-rose-500/30"
            }`}
          >
            <div className="flex items-center gap-3 mb-4">
              {result.status === "clean" ? (
                <CheckCircle2 className="w-8 h-8 text-emerald-400" />
              ) : (
                <AlertTriangle className="w-8 h-8 text-rose-400" />
              )}
              <div>
                <h3 className="text-base font-bold text-white">
                  {result.status === "clean" ? "100% Safe to Publish" : "Copyright Match Detected!"}
                </h3>
                <p className="text-xs text-neutral-400">
                  {result.status === "clean"
                    ? "No audio or video matches found in Meta Rights Manager."
                    : "High risk of strike or mute on Facebook Reels."}
                </p>
              </div>
            </div>

            <div className="space-y-2 text-xs pt-2 border-t border-white/5">
              <div className="flex justify-between">
                <span className="text-neutral-400">Audio Track:</span>
                <span className="text-white font-medium">{result.matchedSong}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-400">Claimant:</span>
                <span className="text-white font-medium">{result.owner}</span>
              </div>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
