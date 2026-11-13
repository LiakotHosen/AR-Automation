"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { getAppState, saveAppState } from "@/lib/store";
import { AduSource } from "@/lib/supabase";
import {
  CloudDownload,
  Plus,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Play,
  Pause,
  Sparkles,
  Coins,
} from "lucide-react";

export default function AduPage() {
  const [state, setState] = useState(getAppState());
  const [targetPageId, setTargetPageId] = useState("");
  const [platform, setPlatform] = useState<"tiktok" | "youtube" | "instagram" | "facebook">("tiktok");
  const [sourceIdentifier, setSourceIdentifier] = useState("");
  const [watermark, setWatermark] = useState("");
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  useEffect(() => {
    const update = () => {
      const s = getAppState();
      setState(s);
      if (s.fbPages.length > 0 && !targetPageId) {
        setTargetPageId(s.fbPages[0].id);
      }
    };
    update();
    window.addEventListener("app_state_updated", update);
    return () => window.removeEventListener("app_state_updated", update);
  }, [targetPageId]);

  const handleAddAdu = (e: React.FormEvent) => {
    e.preventDefault();
    if (!sourceIdentifier.trim()) {
      setMessage({ type: "error", text: "Please enter creator channel URL or username." });
      return;
    }
    if (!targetPageId && state.fbPages.length === 0) {
      setMessage({ type: "error", text: "Please connect a Facebook page first." });
      return;
    }

    const currentState = getAppState();
    const selectedPage = currentState.fbPages.find((p) => p.id === targetPageId);

    const newSource: AduSource = {
      id: "adu_" + Date.now(),
      target_page_id: targetPageId || (state.fbPages[0]?.id ?? "mock_page"),
      target_page_name: selectedPage?.name || "Target Facebook Page",
      source_platform: platform,
      source_identifier: sourceIdentifier.trim(),
      watermark_enabled: !!watermark.trim(),
      watermark_text: watermark.trim() || undefined,
      status: "active",
    };

    currentState.aduSources.unshift(newSource);
    saveAppState(currentState);

    setSourceIdentifier("");
    setWatermark("");
    setMessage({
      type: "success",
      text: `ADU automation launched for ${platform.toUpperCase()}! Cloud worker will monitor for new reels.`,
    });
  };

  const handleToggleStatus = (id: string) => {
    const currentState = getAppState();
    const source = currentState.aduSources.find((s) => s.id === id);
    if (source) {
      source.status = source.status === "active" ? "paused" : "active";
      saveAppState(currentState);
    }
  };

  const handleDeleteAdu = (id: string) => {
    const currentState = getAppState();
    currentState.aduSources = currentState.aduSources.filter((s) => s.id !== id);
    saveAppState(currentState);
  };

  return (
    <DashboardLayout>
      <div className="space-y-8 max-w-5xl">
        {/* Header */}
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            Auto Download & Upload (ADU)
          </h1>
          <p className="text-xs text-neutral-400 mt-1">
            Follow creator accounts on TikTok, Instagram, YouTube, or Facebook and auto-publish new reels to your pages. 1 token per post.
          </p>
        </div>

        {message && (
          <div
            className={`p-4 rounded-xl text-xs flex items-center gap-2 ${
              message.type === "success"
                ? "bg-emerald-500/10 border border-emerald-500/30 text-emerald-400"
                : "bg-rose-500/10 border border-rose-500/30 text-rose-400"
            }`}
          >
            {message.type === "success" ? (
              <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
            )}
            <span>{message.text}</span>
          </div>
        )}

        {/* Create ADU Monitor Form */}
        <div className="p-6 rounded-2xl bg-[#150f14] border border-white/5 space-y-4">
          <h2 className="text-sm font-bold text-white">Setup New ADU Pipeline</h2>

          <form onSubmit={handleAddAdu} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-neutral-300 mb-1.5">Source Social Platform</label>
                <div className="grid grid-cols-4 gap-2">
                  {(["tiktok", "youtube", "instagram", "facebook"] as const).map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setPlatform(p)}
                      className={`py-2 rounded-xl text-xs font-medium uppercase border transition ${
                        platform === p
                          ? "bg-rose-500/20 border-rose-500 text-rose-300"
                          : "bg-black/40 border-white/5 text-neutral-400"
                      }`}
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-neutral-300 mb-1.5">Target Facebook Page</label>
                {state.fbPages.length === 0 ? (
                  <p className="text-xs text-neutral-400 pt-2">
                    No pages connected.{" "}
                    <Link href="/app/pages" className="text-rose-400 underline">
                      Connect page
                    </Link>
                  </p>
                ) : (
                  <select
                    value={targetPageId}
                    onChange={(e) => setTargetPageId(e.target.value)}
                    className="w-full p-2.5 rounded-xl bg-black/40 border border-white/10 text-xs text-white"
                  >
                    {state.fbPages.map((page) => (
                      <option key={page.id} value={page.id} className="bg-neutral-900 text-white">
                        {page.name}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-neutral-300 mb-1.5">
                  Creator Profile URL / Username
                </label>
                <input
                  type="text"
                  required
                  value={sourceIdentifier}
                  onChange={(e) => setSourceIdentifier(e.target.value)}
                  placeholder="e.g. @viralcreators or channel URL"
                  className="w-full p-3 rounded-xl bg-black/40 border border-white/10 text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-rose-500 transition"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-neutral-300 mb-1.5">
                  Watermark Branding Text (Optional)
                </label>
                <input
                  type="text"
                  value={watermark}
                  onChange={(e) => setWatermark(e.target.value)}
                  placeholder="e.g. Follow @MyBrand"
                  className="w-full p-3 rounded-xl bg-black/40 border border-white/10 text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-rose-500 transition"
                />
              </div>
            </div>

            <div className="flex items-center justify-between pt-2">
              <span className="text-xs text-neutral-400 flex items-center gap-1.5">
                <Coins className="w-3.5 h-3.5 text-amber-400" />
                1 token consumed per auto-published reel
              </span>
              <button
                type="submit"
                className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-rose-500 to-rose-600 hover:from-rose-600 hover:to-rose-700 text-white font-semibold text-xs shadow-glow-sm transition flex items-center gap-2"
              >
                <CloudDownload className="w-4 h-4" />
                Activate ADU Worker
              </button>
            </div>
          </form>
        </div>

        {/* Active ADU Pipelines List */}
        <div className="p-6 rounded-2xl bg-[#150f14] border border-white/5 space-y-3">
          <h2 className="text-sm font-bold text-white">Active ADU Pipelines ({state.aduSources.length})</h2>

          {state.aduSources.length === 0 ? (
            <p className="text-xs text-neutral-400 py-6 text-center">No active ADU sources configured yet.</p>
          ) : (
            <div className="space-y-3">
              {state.aduSources.map((source) => (
                <div
                  key={source.id}
                  className="p-4 rounded-xl bg-black/40 border border-white/5 flex items-center justify-between"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-white uppercase">{source.source_platform}</span>
                      <span className="text-xs text-neutral-400">→</span>
                      <span className="text-xs font-bold text-rose-300">{source.target_page_name}</span>
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                          source.status === "active"
                            ? "bg-emerald-500/20 text-emerald-400"
                            : "bg-neutral-800 text-neutral-400"
                        }`}
                      >
                        {source.status.toUpperCase()}
                      </span>
                    </div>
                    <p className="text-xs text-neutral-400">Source: {source.source_identifier}</p>
                    {source.watermark_text && (
                      <p className="text-[10px] text-amber-400">Watermark: "{source.watermark_text}"</p>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleToggleStatus(source.id)}
                      className="p-2 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] text-neutral-300 text-xs transition"
                    >
                      {source.status === "active" ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                    </button>
                    <button
                      onClick={() => handleDeleteAdu(source.id)}
                      className="p-2 text-neutral-500 hover:text-rose-400 transition"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}
