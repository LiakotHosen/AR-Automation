"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { addTokens, deductToken, getAppState, saveAppState } from "@/lib/store";
import { getMediaBlob, saveMediaBlob } from "@/lib/mediaBlobDb";
import { YtChannel, YtPost } from "@/lib/supabase";
import {
  Plus,
  Trash2,
  KeyRound,
  Coins,
  CheckCircle2,
  AlertCircle,
  Upload,
  Loader2,
  ExternalLink,
  Library,
  CalendarClock,
} from "lucide-react";
import { YoutubeIcon } from "@/components/icons/SocialIcons";

export default function YoutubePage() {
  const [state, setState] = useState(getAppState());
  const [selectedChannelId, setSelectedChannelId] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("#shorts #viral");
  const [tags, setTags] = useState("shorts, trending");
  const [visibility, setVisibility] = useState<"public" | "unlisted" | "private">("public");
  const [firstUpload, setFirstUpload] = useState("");
  const [madeForKids, setMadeForKids] = useState(false);
  const [selectedMediaId, setSelectedMediaId] = useState("");
  const [localFile, setLocalFile] = useState<File | null>(null);
  const [mediaUrl, setMediaUrl] = useState("");
  const [connecting, setConnecting] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadingItemId, setUploadingItemId] = useState<string | null>(null);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const syncChannelsFromServer = async () => {
    try {
      const res = await fetch("/api/youtube/channels", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data.channels)) {
        const current = getAppState();
        current.ytChannels = data.channels.map((c: YtChannel) => ({
          id: c.id,
          channel_id: c.channel_id,
          title: c.title,
          thumbnail_url: c.thumbnail_url,
          daily_quota_used: c.daily_quota_used || 0,
          has_tokens: c.has_tokens,
        }));
        saveAppState(current);
      }
    } catch {
      // Ignore sync errors
    }
  };

  useEffect(() => {
    const update = () => {
      const s = getAppState();
      setState(s);
      if (s.ytChannels.length > 0 && !selectedChannelId) {
        setSelectedChannelId(s.ytChannels[0].channel_id);
      }
    };
    update();
    void syncChannelsFromServer();

    const params = new URLSearchParams(window.location.search);
    const connected = params.get("connected");
    const ch = params.get("channel") || "YouTube channel";
    const errParam = params.get("error");
    const mediaId = params.get("mediaId");

    const timer = window.setTimeout(() => {
      if (connected === "1") {
        setMessage({ type: "success", text: `Connected real YouTube channel: ${ch}` });
        window.history.replaceState({}, "", "/app/youtube");
      } else if (errParam) {
        setMessage({ type: "error", text: errParam });
        window.history.replaceState({}, "", "/app/youtube");
      }

      if (mediaId) {
        setSelectedMediaId(mediaId);
        const found = getAppState().mediaFiles.find((m) => m.id === mediaId);
        if (found) {
          setTitle(found.name.replace(/\.[^.]+$/, ""));
        }
      }
    }, 0);

    window.addEventListener("app_state_updated", update);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("app_state_updated", update);
    };
  }, [selectedChannelId]);

  const channelsCount = state.ytChannels.length;
  const scheduledCount = state.ytPosts.filter((p) => p.status === "pending").length;
  const uploadedCount = state.ytPosts.filter((p) => p.status === "published").length;
  const failedCount = state.ytPosts.filter((p) => p.status === "failed").length;

  const handleConnectChannel = async () => {
    const current = getAppState();
    const clientId = current.apiKeys.google_client_id?.trim() || "";
    const clientSecret = current.apiKeys.google_client_secret?.trim() || "";

    if (!clientId || !clientSecret) {
      setMessage({
        type: "error",
        text: "Google OAuth Client ID & Client Secret are missing. Please add them in Settings & API Keys first.",
      });
      return;
    }

    setConnecting(true);
    setMessage(null);
    try {
      const res = await fetch("/api/youtube/oauth/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clientId, clientSecret }),
      });
      const data = await res.json();
      if (!res.ok || !data.authUrl) {
        throw new Error(data.error || "Could not start Google OAuth.");
      }
      window.location.href = data.authUrl;
    } catch (err) {
      setMessage({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to start YouTube OAuth.",
      });
      setConnecting(false);
    }
  };

  const handleDisconnectChannel = async (channelId: string) => {
    await fetch(`/api/youtube/channels?channelId=${encodeURIComponent(channelId)}`, {
      method: "DELETE",
    }).catch(() => undefined);
    const current = getAppState();
    current.ytChannels = current.ytChannels.filter((c) => c.channel_id !== channelId);
    saveAppState(current);
  };

  const handleSelectDeviceFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLocalFile(file);
    setSelectedMediaId("");
    if (!title.trim()) setTitle(file.name.replace(/\.[^.]+$/, ""));
  };

  const dispatchUploadToYouTube = async (params: {
    channelId: string;
    title: string;
    description: string;
    tags: string[];
    visibility: "public" | "unlisted" | "private";
    madeForKids: boolean;
    publishAt?: string;
    mediaUrl?: string;
    binary?: File | Blob | null;
  }) => {
    const form = new FormData();
    form.append("channelId", params.channelId);
    form.append("title", params.title);
    form.append("description", params.description);
    form.append("tags", params.tags.join(", "));
    form.append("visibility", params.visibility);
    form.append("madeForKids", String(params.madeForKids));
    if (params.publishAt) form.append("publishAt", params.publishAt);
    if (params.mediaUrl) form.append("mediaUrl", params.mediaUrl);
    if (params.binary) {
      const filename = params.binary instanceof File ? params.binary.name : "ar-short.mp4";
      form.append("file", params.binary, filename);
    }

    const res = await fetch("/api/youtube/upload", {
      method: "POST",
      body: form,
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.error || "YouTube upload failed.");
    }
    return data as {
      success: true;
      videoId: string;
      watchUrl: string;
      dailyQuotaUsed?: number;
      message: string;
    };
  };

  const handleUploadOrQueue = async (uploadNow: boolean) => {
    if (state.ytChannels.length === 0) {
      setMessage({ type: "error", text: "Please connect a YouTube channel first." });
      return;
    }
    if (!title.trim()) {
      setMessage({ type: "error", text: "Please enter a video title." });
      return;
    }

    const binary = localFile
      ? localFile
      : selectedMediaId
      ? await getMediaBlob(selectedMediaId)
      : null;

    if (!binary && !mediaUrl.trim()) {
      setMessage({
        type: "error",
        text: "Please pick a video from Media Library, upload a video file from your device, or enter a public HTTPS URL.",
      });
      return;
    }

    if (!deductToken(1, `YouTube ${uploadNow ? "upload" : "schedule"}`)) {
      setMessage({ type: "error", text: "Insufficient tokens! Please top up your wallet." });
      return;
    }

    const currentState = getAppState();
    const targetChannel =
      currentState.ytChannels.find((c) => c.channel_id === selectedChannelId) ||
      currentState.ytChannels[0];

    let persistedMediaId = selectedMediaId;
    if (!persistedMediaId && localFile) {
      persistedMediaId = `yt_local_${Date.now()}`;
      await saveMediaBlob(persistedMediaId, localFile);
    }

    const parsedTags = tags
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);

    const newYtPost: YtPost = {
      id: "yt_post_" + Date.now(),
      channel_id: targetChannel.channel_id,
      channel_title: targetChannel.title,
      media_url: mediaUrl.trim(),
      media_id: persistedMediaId || undefined,
      title: title.trim(),
      description: description.trim(),
      tags: parsedTags,
      visibility,
      made_for_kids: madeForKids,
      scheduled_at: firstUpload || new Date().toISOString(),
      status: uploadNow ? "processing" : "pending",
    };

    // If scheduled > 5 mins in future, upload directly as scheduled private video on YouTube!
    const schedMs = firstUpload ? Date.parse(firstUpload) : 0;
    const isFutureSchedule = !uploadNow && schedMs > Date.now() + 5 * 60 * 1000;

    if (!uploadNow && !isFutureSchedule) {
      currentState.ytPosts.unshift(newYtPost);
      saveAppState(currentState);
      setTitle("");
      setLocalFile(null);
      setSelectedMediaId("");
      setMediaUrl("");
      setMessage({
        type: "success",
        text: "Saved to YouTube Queue! Click 'Upload Now' anytime (or pick a future time 5+ min ahead to schedule natively on YouTube).",
      });
      return;
    }

    setUploading(true);
    setMessage(null);

    try {
      const result = await dispatchUploadToYouTube({
        channelId: targetChannel.channel_id,
        title: newYtPost.title,
        description: newYtPost.description,
        tags: parsedTags,
        visibility,
        madeForKids,
        publishAt: isFutureSchedule ? new Date(schedMs).toISOString() : undefined,
        mediaUrl: mediaUrl.trim(),
        binary,
      });

      newYtPost.status = "published";
      newYtPost.published_video_id = result.videoId;
      currentState.ytPosts.unshift(newYtPost);
      if (typeof result.dailyQuotaUsed === "number") {
        targetChannel.daily_quota_used = result.dailyQuotaUsed;
      }
      saveAppState(currentState);

      setTitle("");
      setLocalFile(null);
      setSelectedMediaId("");
      setMediaUrl("");
      setMessage({ type: "success", text: `${result.message} (${result.watchUrl})` });
    } catch (err) {
      addTokens(1, "Refund: YouTube upload failed");
      const errMsg = err instanceof Error ? err.message : "YouTube upload failed.";
      newYtPost.status = "failed";
      newYtPost.error_message = errMsg;
      currentState.ytPosts.unshift(newYtPost);
      saveAppState(currentState);
      setMessage({ type: "error", text: errMsg });
    } finally {
      setUploading(false);
    }
  };

  const handleUploadQueuedItem = async (postId: string) => {
    const currentState = getAppState();
    const post = currentState.ytPosts.find((p) => p.id === postId);
    if (!post) return;

    setUploadingItemId(postId);
    setMessage(null);

    try {
      const binary = post.media_id ? await getMediaBlob(post.media_id) : null;
      const result = await dispatchUploadToYouTube({
        channelId: post.channel_id,
        title: post.title,
        description: post.description,
        tags: post.tags,
        visibility: post.visibility,
        madeForKids: Boolean(post.made_for_kids),
        mediaUrl: post.media_url,
        binary,
      });

      const latest = getAppState();
      const target = latest.ytPosts.find((p) => p.id === postId);
      if (target) {
        target.status = "published";
        target.published_video_id = result.videoId;
        target.error_message = undefined;
      }
      const ch = latest.ytChannels.find((c) => c.channel_id === post.channel_id);
      if (ch && typeof result.dailyQuotaUsed === "number") {
        ch.daily_quota_used = result.dailyQuotaUsed;
      }
      saveAppState(latest);
      setMessage({ type: "success", text: `${result.message} (${result.watchUrl})` });
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : "YouTube upload failed.";
      const latest = getAppState();
      const target = latest.ytPosts.find((p) => p.id === postId);
      if (target) {
        target.status = "failed";
        target.error_message = errMsg;
        saveAppState(latest);
      }
      setMessage({ type: "error", text: errMsg });
    } finally {
      setUploadingItemId(null);
    }
  };

  const handleDeletePost = (id: string) => {
    const currentState = getAppState();
    currentState.ytPosts = currentState.ytPosts.filter((p) => p.id !== id);
    saveAppState(currentState);
  };

  const selectedLibraryItem = state.mediaFiles.find((m) => m.id === selectedMediaId);

  return (
    <DashboardLayout>
      <div className="space-y-8 max-w-5xl">
        {/* Title */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-white flex items-center gap-2">
              YouTube Uploader & Scheduler
            </h1>
            <p className="text-xs text-neutral-400 mt-1">
              Connect your Google account via OAuth + PKCE and upload Shorts or Videos directly using YouTube Data API v3.
            </p>
          </div>
          <button
            onClick={() => void handleConnectChannel()}
            disabled={connecting}
            className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-rose-500 to-rose-600 hover:from-rose-600 hover:to-rose-700 text-white font-semibold text-xs shadow-glow-sm transition flex items-center gap-2 self-start md:self-auto disabled:opacity-50"
          >
            {connecting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
            Connect YouTube Channel
          </button>
        </div>

        {/* Quota BYOK Banner */}
        <div className="p-4 rounded-xl bg-[#150f14] border border-rose-500/20 flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-3">
            <KeyRound className="w-5 h-5 text-rose-400" />
            <div>
              <p className="font-bold text-white">Your Google OAuth App (own 10,000 units/day YouTube quota)</p>
              <p className="text-neutral-400">
                Save your Google Client ID & Secret in Settings first, then click Connect YouTube Channel above.
              </p>
            </div>
          </div>
          <Link
            href="/app/settings"
            className="px-4 py-2 rounded-lg bg-rose-600/30 hover:bg-rose-600/50 text-rose-200 border border-rose-500/30 text-xs font-medium transition text-center"
          >
            Configure in Settings
          </Link>
        </div>

        {/* Stats Row */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="p-4 rounded-xl bg-[#150f14] border border-white/5">
            <p className="text-xs text-neutral-400">CHANNELS</p>
            <p className="text-2xl font-black text-rose-500 mt-1">{channelsCount}</p>
          </div>
          <div className="p-4 rounded-xl bg-[#150f14] border border-white/5">
            <p className="text-xs text-neutral-400">QUEUED</p>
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
              <p className="text-xs text-neutral-300 font-medium">No channels connected yet</p>
              <p className="text-[11px] text-neutral-500 mt-1 max-w-sm">
                Add your Google Client ID & Secret in Settings, then click Connect YouTube Channel to authorize via Google OAuth.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {state.ytChannels.map((ch) => (
                <div
                  key={ch.channel_id}
                  className="p-4 rounded-xl bg-black/40 border border-white/5 flex items-center justify-between"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-full bg-red-600/20 text-red-500 flex items-center justify-center font-bold overflow-hidden">
                      {ch.thumbnail_url ? (
                        <img src={ch.thumbnail_url} alt={ch.title} className="w-full h-full object-cover" />
                      ) : (
                        <YoutubeIcon className="w-5 h-5 fill-current" />
                      )}
                    </div>
                    <div>
                      <p className="text-xs font-bold text-white">{ch.title}</p>
                      <p className="text-[10px] text-neutral-400">
                        Quota used today: {(ch.daily_quota_used || 0).toLocaleString()} / 10,000 units
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded text-[10px] bg-emerald-500/20 text-emerald-400 font-semibold">
                      Connected
                    </span>
                    <button
                      onClick={() => void handleDisconnectChannel(ch.channel_id)}
                      className="p-1.5 text-neutral-500 hover:text-rose-400 transition"
                      title="Disconnect channel"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Upload Settings Form */}
        <div className="p-6 rounded-2xl bg-[#150f14] border border-white/5 space-y-4">
          <h2 className="text-sm font-bold text-white">Upload Settings & Scheduling</h2>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleUploadOrQueue(false);
            }}
            className="space-y-4"
          >
            {state.ytChannels.length > 0 && (
              <div>
                <label className="block text-xs font-medium text-neutral-300 mb-1.5">Target Channel</label>
                <select
                  value={selectedChannelId}
                  onChange={(e) => setSelectedChannelId(e.target.value)}
                  className="w-full p-3 rounded-xl bg-black/40 border border-white/10 text-xs text-white focus:outline-none focus:border-rose-500"
                >
                  {state.ytChannels.map((ch) => (
                    <option key={ch.channel_id} value={ch.channel_id} className="bg-neutral-900">
                      {ch.title}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Video File Picker (Media Library / Device / HTTPS URL) */}
            <div className="p-4 rounded-xl bg-black/30 border border-white/10 space-y-3">
              <label className="block text-xs font-medium text-neutral-300">
                Select Video File (Resumable upload directly to YouTube — zero Supabase Storage used)
              </label>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <span className="block text-[11px] text-neutral-400 mb-1 flex items-center gap-1">
                    <Library className="w-3 h-3" /> From Media Library
                  </span>
                  <select
                    value={selectedMediaId}
                    onChange={(e) => {
                      setSelectedMediaId(e.target.value);
                      if (e.target.value) {
                        setLocalFile(null);
                        const found = state.mediaFiles.find((m) => m.id === e.target.value);
                        if (found && !title.trim()) setTitle(found.name.replace(/\.[^.]+$/, ""));
                      }
                    }}
                    className="w-full p-2.5 rounded-xl bg-black/50 border border-white/10 text-xs text-white focus:outline-none focus:border-rose-500"
                  >
                    <option value="" className="bg-neutral-900">
                      -- Choose from Media Library ({state.mediaFiles.length}) --
                    </option>
                    {state.mediaFiles.map((m) => (
                      <option key={m.id} value={m.id} className="bg-neutral-900">
                        {m.name} ({(m.size / (1024 * 1024)).toFixed(1)} MB)
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <span className="block text-[11px] text-neutral-400 mb-1 flex items-center gap-1">
                    <Upload className="w-3 h-3" /> Or Pick Video from Device
                  </span>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="video/*"
                    onChange={handleSelectDeviceFile}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full p-2.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-xs text-neutral-200 text-left truncate transition"
                  >
                    {localFile
                      ? `Selected: ${localFile.name} (${(localFile.size / (1024 * 1024)).toFixed(1)} MB)`
                      : selectedLibraryItem
                      ? `Using Library: ${selectedLibraryItem.name}`
                      : "Choose video file..."}
                  </button>
                </div>
              </div>

              <div>
                <span className="block text-[11px] text-neutral-400 mb-1">
                  Or Public HTTPS Video URL (optional)
                </span>
                <input
                  type="url"
                  value={mediaUrl}
                  onChange={(e) => setMediaUrl(e.target.value)}
                  placeholder="https://example.com/short.mp4"
                  className="w-full p-2.5 rounded-xl bg-black/50 border border-white/10 text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-rose-500 transition"
                />
              </div>
            </div>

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

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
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
                <label className="block text-xs font-medium text-neutral-300 mb-1.5">
                  Schedule Publish Time (Optional — YouTube requires 5+ min future)
                </label>
                <input
                  type="datetime-local"
                  value={firstUpload}
                  onChange={(e) => setFirstUpload(e.target.value)}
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
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-white/5">
              <span className="text-xs text-neutral-400 flex items-center gap-1.5">
                <Coins className="w-3.5 h-3.5 text-amber-400" />
                Cost: 1 token (Balance: {state.profile.token_balance})
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  disabled={uploading}
                  className="px-5 py-2.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-white font-semibold text-xs transition flex items-center gap-2 disabled:opacity-50"
                >
                  <CalendarClock className="w-4 h-4" />
                  Queue / Schedule
                </button>
                <button
                  type="button"
                  disabled={uploading}
                  onClick={() => void handleUploadOrQueue(true)}
                  className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-rose-500 to-rose-600 hover:from-rose-600 hover:to-rose-700 text-white font-semibold text-xs shadow-glow-sm transition flex items-center gap-2 disabled:opacity-50"
                >
                  {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                  {uploading ? "Uploading to YouTube..." : "Upload Now"}
                </button>
              </div>
            </div>
          </form>
        </div>

        {/* Upload Queue */}
        <div className="p-6 rounded-2xl bg-[#150f14] border border-white/5 space-y-3">
          <h2 className="text-sm font-bold text-white">YouTube Uploads & Queue ({state.ytPosts.length})</h2>
          {state.ytPosts.length === 0 ? (
            <p className="text-xs text-neutral-400 py-4 text-center">Nothing uploaded or scheduled yet.</p>
          ) : (
            <div className="space-y-2">
              {state.ytPosts.map((post) => (
                <div
                  key={post.id}
                  className="p-3.5 rounded-xl bg-black/40 border border-white/5 flex flex-col md:flex-row md:items-center justify-between gap-3"
                >
                  <div>
                    <p className="text-xs font-bold text-white">{post.title}</p>
                    <p className="text-[10px] text-neutral-400">
                      {post.channel_title ? `${post.channel_title} • ` : ""}
                      Visibility: {post.visibility.toUpperCase()} • {new Date(post.scheduled_at).toLocaleString()}
                    </p>
                    {post.error_message && (
                      <p className="text-[11px] text-rose-400 mt-1">{post.error_message}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                        post.status === "published"
                          ? "bg-emerald-500/20 text-emerald-400"
                          : post.status === "failed"
                          ? "bg-rose-500/20 text-rose-400"
                          : "bg-amber-500/20 text-amber-400"
                      }`}
                    >
                      {post.status.toUpperCase()}
                    </span>
                    {post.published_video_id && (
                      <a
                        href={`https://www.youtube.com/watch?v=${post.published_video_id}`}
                        target="_blank"
                        rel="noreferrer"
                        className="px-2.5 py-1 rounded-lg bg-red-600/20 hover:bg-red-600/30 text-rose-300 text-xs font-medium flex items-center gap-1"
                      >
                        <ExternalLink className="w-3 h-3" /> Watch
                      </a>
                    )}
                    {(post.status === "pending" || post.status === "failed") && (
                      <button
                        disabled={uploadingItemId === post.id}
                        onClick={() => void handleUploadQueuedItem(post.id)}
                        className="px-2.5 py-1 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-400 border border-emerald-500/30 text-xs font-medium flex items-center gap-1 disabled:opacity-50"
                      >
                        {uploadingItemId === post.id ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : (
                          <Upload className="w-3 h-3" />
                        )}
                        Upload Now
                      </button>
                    )}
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
