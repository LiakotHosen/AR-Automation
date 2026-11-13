"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { getAppState, saveAppState, deductToken } from "@/lib/store";
import { YtChannel, YtPost } from "@/lib/supabase";
import {
  Plus,
  Trash2,
  Calendar,
  Clock,
  KeyRound,
  Coins,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
} from "lucide-react";
import { YoutubeIcon } from "@/components/icons/SocialIcons";

export default function YoutubePage() {
  const [state, setState] = useState(getAppState());
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("#shorts #viral");
  const [tags, setTags] = useState("funny, shorts, trending");
  const [visibility, setVisibility] = useState<"public" | "unlisted" | "private">("public");
  const [firstUpload, setFirstUpload] = useState("");
  const [gapHours, setGapHours] = useState(4);
  const [madeForKids, setMadeForKids] = useState(false);
  const [autoFolder, setAutoFolder] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  useEffect(() => {
    const update = () => setState(getAppState());
    update();
    window.addEventListener("app_state_updated", update);
    return () => window.removeEventListener("app_state_updated", update);
  }, []);

  const channelsCount = state.ytChannels.length;
  const scheduledCount = state.ytPosts.filter((p) => p.status === "pending").length;
  const uploadedCount = state.ytPosts.filter((p) => p.status === "published").length;
  const failedCount = state.ytPosts.filter((p) => p.status === "failed").length;

  const handleConnectChannel = () => {
    const currentState = getAppState();
    const newChannel: YtChannel = {
      id: "yt_ch_" + Date.now(),
      channel_id: "UC" + Math.random().toString(36).substring(2, 12),
      title: `AI Creator Studio ${channelsCount + 1}`,
      daily_quota_used: 1600,
    };
    currentState.ytChannels.push(newChannel);
    saveAppState(currentState);
    setMessage({ type: "success", text: `Connected channel: ${newChannel.title}` });
  };

  const handleScheduleUpload = (e: React.FormEvent) => {
    e.preventDefault();
    if (state.ytChannels.length === 0) {
      setMessage({ type: "error", text: "Please connect a YouTube channel first." });
      return;
    }
    if (!title.trim()) {
      setMessage({ type: "error", text: "Please enter a video title." });
      return;
    }

    const success = deductToken(1, "YouTube video schedule");
    if (!success) {
      setMessage({ type: "error", text: "Insufficient tokens! Please top up your wallet." });
      return;
    }

    const currentState = getAppState();
    const newYtPost: YtPost = {
      id: "yt_post_" + Date.now(),
      channel_id: currentState.ytChannels[0].id,
      media_url: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4",
      title: title.trim(),
      description: description.trim(),
      tags: tags.split(",").map((t) => t.trim()),
      visibility,
      scheduled_at: firstUpload || new Date(Date.now() + 3600 * 1000).toISOString(),
      status: "pending",
    };

    currentState.ytPosts.unshift(newYtPost);
    saveAppState(currentState);
    setTitle("");
    setMessage({ type: "success", text: "YouTube upload scheduled successfully! 1 token used." });
  };

  const handleDeletePost = (id: string) => {
    const currentState = getAppState();
    currentState.ytPosts = currentState.ytPosts.filter((p) => p.id !== id);
    saveAppState(currentState);
  };

  return (
    <DashboardLayout>
      <div className="space-y-8 max-w-5xl">
        {/* Title */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-white flex items-center gap-2">
              YouTube Scheduler
            </h1>
            <p className="text-xs text-neutral-400 mt-1">
              Connect multiple YouTube channels and schedule bulk uploads from your library — even while offline.
            </p>
          </div>
          <button
            onClick={handleConnectChannel}
            className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-rose-500 to-rose-600 hover:from-rose-600 hover:to-rose-700 text-white font-semibold text-xs shadow-glow-sm transition flex items-center gap-2 self-start md:self-auto"
          >
            <Plus className="w-4 h-4" />
            Connect YouTube Channel
          </button>
        </div>

        {/* Quota BYOK Banner */}
        <div className="p-4 rounded-xl bg-[#150f14] border border-rose-500/20 flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-3">
            <KeyRound className="w-5 h-5 text-rose-400" />
            <div>
              <p className="font-bold text-white">Your Google App (own YouTube quota)</p>
              <p className="text-neutral-400">
                Required — each user uses their own 10,000 units/day Google quota for free.
              </p>
            </div>
          </div>
          <Link
            href="/app/settings"
            className="px-4 py-2 rounded-lg bg-rose-600/30 hover:bg-rose-600/50 text-rose-200 border border-rose-500/30 text-xs font-medium transition text-center"
          >
            Set up (2 min)
          </Link>
        </div>

        {/* Stats Row */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="p-4 rounded-xl bg-[#150f14] border border-white/5">
            <p className="text-xs text-neutral-400">CHANNELS</p>
            <p className="text-2xl font-black text-rose-500 mt-1">{channelsCount}</p>
          </div>
          <div className="p-4 rounded-xl bg-[#150f14] border border-white/5">
            <p className="text-xs text-neutral-400">SCHEDULED</p>
            <p className="text-2xl font-black text-amber-500 mt-1">{scheduledCount}</p>
          </div>
          <div className="p-4 rounded-xl bg-[#150f14] border border-white/5">
            <p className="text-xs text-neutral-400">UPLOADED</p>
            <p className="text-2xl font-black text-emerald-500 mt-1">{uploadedCount}</p>
          </div>
          <div className="p-4 rounded-xl bg-[#150f14] border border-white/5">
            <p className="text-xs text-neutral-400">FAILED</p>
            <p className="text-2xl font-black text-neutral-400 mt-1">{failedCount}</p>
          </div>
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

        {/* Connected Channels List */}
        <div className="p-6 rounded-2xl bg-[#150f14] border border-white/5">
          <h2 className="text-sm font-bold text-white mb-3">Connected Channels</h2>
          {state.ytChannels.length === 0 ? (
            <div className="p-8 rounded-xl bg-black/30 border border-white/5 text-center flex flex-col items-center">
              <YoutubeIcon className="w-10 h-10 text-rose-500/60 mb-2" />
              <p className="text-xs text-neutral-300 font-medium">No channels yet</p>
              <p className="text-[11px] text-neutral-500 mt-1 max-w-sm">
                Press Connect, choose your Google account (or Brand account) and allow upload permissions.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {state.ytChannels.map((ch) => (
                <div
                  key={ch.id}
                  className="p-4 rounded-xl bg-black/40 border border-white/5 flex items-center justify-between"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-full bg-red-600/20 text-red-500 flex items-center justify-center font-bold">
                      <YoutubeIcon className="w-5 h-5 fill-current" />
                    </div>
                    <div>
                      <p className="text-xs font-bold text-white">{ch.title}</p>
                      <p className="text-[10px] text-neutral-400">
                        Quota used: {ch.daily_quota_used.toLocaleString()} / 10,000 units
                      </p>
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded text-[10px] bg-emerald-500/20 text-emerald-400 font-semibold">
                    Connected
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Upload Settings Form */}
        <div className="p-6 rounded-2xl bg-[#150f14] border border-white/5 space-y-4">
          <h2 className="text-sm font-bold text-white">Upload Settings & Scheduling</h2>

          <form onSubmit={handleScheduleUpload} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-neutral-300 mb-1.5">Video Title</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Catchy YouTube video title..."
                className="w-full p-3 rounded-xl bg-black/40 border border-white/10 text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-rose-500 transition"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-neutral-300 mb-1.5">Description</label>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="#shorts #viral..."
                className="w-full p-3 rounded-xl bg-black/40 border border-white/10 text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-rose-500 transition"
              ></textarea>
            </div>

            <div>
              <label className="block text-xs font-medium text-neutral-300 mb-1.5">Tags (comma separated)</label>
              <input
                type="text"
                value={tags}
                onChange={(e) => setTags(e.target.value)}
                placeholder="funny, shorts, trending"
                className="w-full p-3 rounded-xl bg-black/40 border border-white/10 text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-rose-500 transition"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-neutral-300 mb-1.5">Visibility</label>
                <div className="grid grid-cols-3 gap-1">
                  {(["public", "unlisted", "private"] as const).map((v) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => setVisibility(v)}
                      className={`py-2 rounded-lg text-xs font-medium uppercase border transition ${
                        visibility === v
                          ? "bg-rose-500/20 border-rose-500 text-rose-300"
                          : "bg-black/40 border-white/5 text-neutral-400"
                      }`}
                    >
                      {v}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-neutral-300 mb-1.5">First Upload Time</label>
                <input
                  type="datetime-local"
                  value={firstUpload}
                  onChange={(e) => setFirstUpload(e.target.value)}
                  className="w-full p-2.5 rounded-xl bg-black/40 border border-white/10 text-xs text-white focus:outline-none focus:border-rose-500 transition"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-neutral-300 mb-1.5">Gap (hours)</label>
                <input
                  type="number"
                  min={1}
                  max={48}
                  value={gapHours}
                  onChange={(e) => setGapHours(Number(e.target.value))}
                  className="w-full p-2.5 rounded-xl bg-black/40 border border-white/10 text-xs text-white focus:outline-none focus:border-rose-500 transition"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-6 pt-2 text-xs text-neutral-300">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={madeForKids}
                  onChange={(e) => setMadeForKids(e.target.checked)}
                  className="rounded accent-rose-500"
                />
                <span>Made for kids</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoFolder}
                  onChange={(e) => setAutoFolder(e.target.checked)}
                  className="rounded accent-rose-500"
                />
                <span>Auto folder — keep uploading new videos added to selected folder</span>
              </label>
            </div>

            <div className="flex items-center justify-between pt-4 border-t border-white/5">
              <span className="text-xs text-neutral-400 flex items-center gap-1.5">
                <Coins className="w-3.5 h-3.5 text-amber-400" />
                Cost: 1 token (Balance: {state.profile.token_balance})
              </span>
              <button
                type="submit"
                className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-rose-500 to-rose-600 hover:from-rose-600 hover:to-rose-700 text-white font-semibold text-xs shadow-glow-sm transition"
              >
                Schedule YouTube Upload
              </button>
            </div>
          </form>
        </div>

        {/* Upload Queue */}
        <div className="p-6 rounded-2xl bg-[#150f14] border border-white/5 space-y-3">
          <h2 className="text-sm font-bold text-white">YouTube Upload Queue ({state.ytPosts.length})</h2>
          {state.ytPosts.length === 0 ? (
            <p className="text-xs text-neutral-400 py-4 text-center">Nothing scheduled yet.</p>
          ) : (
            <div className="space-y-2">
              {state.ytPosts.map((post) => (
                <div
                  key={post.id}
                  className="p-3.5 rounded-xl bg-black/40 border border-white/5 flex items-center justify-between"
                >
                  <div>
                    <p className="text-xs font-bold text-white">{post.title}</p>
                    <p className="text-[10px] text-neutral-400">
                      Visibility: {post.visibility.toUpperCase()} • Scheduled: {new Date(post.scheduled_at).toLocaleString()}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-amber-500/20 text-amber-400">
                      {post.status.toUpperCase()}
                    </span>
                    <button
                      onClick={() => handleDeletePost(post.id)}
                      className="p-1.5 text-neutral-500 hover:text-rose-400 transition"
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
