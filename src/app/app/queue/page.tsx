"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { addTokens, deductToken, getAppState, saveAppState } from "@/lib/store";
import { getMediaBlob, saveMediaBlob } from "@/lib/mediaBlobDb";
import { QueuePost } from "@/lib/supabase";
import {
  CalendarClock,
  Film,
  Image as ImageIcon,
  Type,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Clock,
  Send,
  Coins,
  Upload,
  Loader2,
  ExternalLink,
  Library,
} from "lucide-react";

export default function QueuePage() {
  const [state, setState] = useState(getAppState());
  const [selectedPageId, setSelectedPageId] = useState("");
  const [postType, setPostType] = useState<"reel" | "video" | "photo" | "text">("reel");
  const [title, setTitle] = useState("");
  const [caption, setCaption] = useState("");
  const [mediaUrl, setMediaUrl] = useState("");
  const [selectedMediaId, setSelectedMediaId] = useState("");
  const [localFile, setLocalFile] = useState<File | null>(null);
  const [scheduledAt, setScheduledAt] = useState("");
  const [loading, setLoading] = useState(false);
  const [publishingId, setPublishingId] = useState<string | null>(null);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const update = () => {
      const s = getAppState();
      setState(s);
      if (s.fbPages.length > 0 && !selectedPageId) {
        setSelectedPageId(s.fbPages[0].id);
      }
    };
    update();

    const params = new URLSearchParams(window.location.search);
    const mediaId = params.get("mediaId");
    const timer = window.setTimeout(() => {
      if (mediaId) {
        setSelectedMediaId(mediaId);
        const found = getAppState().mediaFiles.find((m) => m.id === mediaId);
        if (found) {
          if (found.mime_type?.startsWith("image/")) setPostType("photo");
          else setPostType("reel");
          setTitle(found.name.replace(/\.[^.]+$/, ""));
        }
      }
    }, 0);

    window.addEventListener("app_state_updated", update);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("app_state_updated", update);
    };
  }, [selectedPageId]);

  const handleSelectDeviceFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLocalFile(file);
    setSelectedMediaId("");
    if (file.type.startsWith("image/")) setPostType("photo");
    else if (postType === "text" || postType === "photo") setPostType("reel");
    if (!title.trim()) setTitle(file.name.replace(/\.[^.]+$/, ""));
  };

  const resolveBinaryForPost = async (opts: {
    file?: File | null;
    mediaId?: string;
  }): Promise<File | Blob | null> => {
    if (opts.file) return opts.file;
    if (opts.mediaId) {
      const blob = await getMediaBlob(opts.mediaId);
      if (blob) return blob;
    }
    return null;
  };

  const dispatchToFacebook = async (params: {
    pageId: string;
    legacyToken?: string;
    postType: "reel" | "video" | "photo" | "text";
    title?: string;
    caption: string;
    mediaUrl?: string;
    binary?: File | Blob | null;
    scheduledAt?: string;
    publishNow: boolean;
  }) => {
    const form = new FormData();
    form.append("pageId", params.pageId);
    if (params.legacyToken && params.legacyToken !== "[sealed]") {
      form.append("pageAccessToken", params.legacyToken);
    }
    form.append("postType", params.postType);
    form.append("caption", params.caption);
    if (params.title) form.append("title", params.title);
    if (params.mediaUrl) form.append("mediaUrl", params.mediaUrl);
    if (params.scheduledAt) form.append("scheduledAt", params.scheduledAt);
    form.append("publishNow", String(params.publishNow));
    if (params.binary) {
      const filename =
        params.binary instanceof File
          ? params.binary.name
          : `ar-upload.${params.postType === "photo" ? "jpg" : "mp4"}`;
      form.append("file", params.binary, filename);
    }

    const res = await fetch("/api/facebook/post", {
      method: "POST",
      body: form,
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.error || "Meta Graph API failed to publish.");
    }
    return data as {
      success: true;
      postId: string;
      permalinkUrl?: string;
      message: string;
    };
  };

  const handlePublishOrQueue = async (publishNow: boolean) => {
    if (!selectedPageId) {
      setMessage({ type: "error", text: "Please connect and select a Facebook page first." });
      return;
    }
    if (!caption.trim()) {
      setMessage({ type: "error", text: "Please provide a post caption." });
      return;
    }

    const binary = await resolveBinaryForPost({
      file: localFile,
      mediaId: selectedMediaId,
    });

    if (postType !== "text" && !binary && !mediaUrl.trim()) {
      setMessage({
        type: "error",
        text: "Please pick a file from Media Library, upload a video/photo from your device, or enter a public HTTPS URL.",
      });
      return;
    }

    if (!deductToken(1, `${publishNow ? "Published" : "Queued"} ${postType} on Facebook`)) {
      setMessage({
        type: "error",
        text: "Insufficient tokens! You need 1 token to publish or schedule a post.",
      });
      return;
    }

    setLoading(true);
    setMessage(null);

    const currentState = getAppState();
    const selectedPage = currentState.fbPages.find(
      (p) => p.id === selectedPageId || p.page_id === selectedPageId
    );
    if (!selectedPage) {
      addTokens(1, "Refund: Facebook page not found");
      setLoading(false);
      setMessage({ type: "error", text: "Selected Facebook page not found." });
      return;
    }

    let persistedMediaId = selectedMediaId;
    if (!persistedMediaId && localFile) {
      persistedMediaId = `fb_local_${Date.now()}`;
      await saveMediaBlob(persistedMediaId, localFile);
    }

    const postId = "post_" + Date.now();
    const newPost: QueuePost = {
      id: postId,
      page_id: selectedPage.page_id,
      page_name: selectedPage.name,
      post_type: postType,
      media_url: mediaUrl.trim() || undefined,
      media_id: persistedMediaId || undefined,
      title: title.trim() || undefined,
      caption: caption.trim(),
      scheduled_at: scheduledAt || new Date().toISOString(),
      status: publishNow ? "processing" : "pending",
    };

    if (!publishNow) {
      // Save locally or schedule natively on Meta if >= 11 mins in future
      const scheduleMs = scheduledAt ? Date.parse(scheduledAt) : 0;
      const canNativeSchedule =
        scheduleMs > Date.now() + 11 * 60 * 1000 &&
        scheduleMs < Date.now() + 29 * 24 * 60 * 60 * 1000;

      if (canNativeSchedule) {
        try {
          const result = await dispatchToFacebook({
            pageId: selectedPage.page_id,
            legacyToken: selectedPage.access_token,
            postType,
            title: title.trim(),
            caption: caption.trim(),
            mediaUrl: mediaUrl.trim(),
            binary,
            scheduledAt,
            publishNow: false,
          });
          newPost.status = "published";
          newPost.published_post_id = result.postId;
          newPost.permalink_url = result.permalinkUrl;
          currentState.queuePosts.unshift(newPost);
          saveAppState(currentState);
          setTitle("");
          setCaption("");
          setMediaUrl("");
          setLocalFile(null);
          setSelectedMediaId("");
          setLoading(false);
          setMessage({ type: "success", text: result.message });
          return;
        } catch (err) {
          addTokens(1, "Refund: Facebook scheduling failed");
          setLoading(false);
          setMessage({
            type: "error",
            text: err instanceof Error ? err.message : "Failed to schedule on Facebook.",
          });
          return;
        }
      }

      currentState.queuePosts.unshift(newPost);
      saveAppState(currentState);
      setTitle("");
      setCaption("");
      setMediaUrl("");
      setLocalFile(null);
      setSelectedMediaId("");
      setLoading(false);
      setMessage({
        type: "success",
        text: "Saved to Queue! Click 'Publish Now' anytime (Meta native scheduling requires 11+ min future time).",
      });
      return;
    }

    try {
      const result = await dispatchToFacebook({
        pageId: selectedPage.page_id,
        legacyToken: selectedPage.access_token,
        postType,
        title: title.trim(),
        caption: caption.trim(),
        mediaUrl: mediaUrl.trim(),
        binary,
        publishNow: true,
      });

      newPost.status = "published";
      newPost.published_post_id = result.postId;
      newPost.permalink_url = result.permalinkUrl;
      currentState.queuePosts.unshift(newPost);
      saveAppState(currentState);

      setTitle("");
      setCaption("");
      setMediaUrl("");
      setLocalFile(null);
      setSelectedMediaId("");
      setMessage({ type: "success", text: result.message });
    } catch (err) {
      addTokens(1, "Refund: Facebook publish failed");
      newPost.status = "failed";
      newPost.error_message = err instanceof Error ? err.message : "Failed to publish.";
      currentState.queuePosts.unshift(newPost);
      saveAppState(currentState);
      setMessage({ type: "error", text: newPost.error_message });
    } finally {
      setLoading(false);
    }
  };

  const handleDeletePost = (postId: string) => {
    const currentState = getAppState();
    currentState.queuePosts = currentState.queuePosts.filter((p) => p.id !== postId);
    saveAppState(currentState);
  };

  const handlePublishQueuedItem = async (postId: string) => {
    const currentState = getAppState();
    const post = currentState.queuePosts.find((p) => p.id === postId);
    if (!post) return;

    const page = currentState.fbPages.find(
      (p) => p.page_id === post.page_id || p.id === post.page_id
    );
    if (!page) {
      setMessage({ type: "error", text: "Target Facebook Page is no longer connected." });
      return;
    }

    setPublishingId(postId);
    setMessage(null);

    try {
      const binary = await resolveBinaryForPost({ mediaId: post.media_id });
      const result = await dispatchToFacebook({
        pageId: page.page_id,
        legacyToken: page.access_token,
        postType: post.post_type,
        title: post.title,
        caption: post.caption,
        mediaUrl: post.media_url,
        binary,
        publishNow: true,
      });

      const latest = getAppState();
      const target = latest.queuePosts.find((p) => p.id === postId);
      if (target) {
        target.status = "published";
        target.published_post_id = result.postId;
        target.permalink_url = result.permalinkUrl;
        target.error_message = undefined;
        saveAppState(latest);
      }
      setMessage({ type: "success", text: result.message });
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : "Failed to publish to Facebook.";
      const latest = getAppState();
      const target = latest.queuePosts.find((p) => p.id === postId);
      if (target) {
        target.status = "failed";
        target.error_message = errMsg;
        saveAppState(latest);
      }
      setMessage({ type: "error", text: errMsg });
    } finally {
      setPublishingId(null);
    }
  };

  const selectedLibraryItem = state.mediaFiles.find((m) => m.id === selectedMediaId);

  return (
    <DashboardLayout>
      <div className="space-y-8 max-w-5xl">
        {/* Title */}
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            Facebook Scheduler & Publisher
          </h1>
          <p className="text-xs text-neutral-400 mt-1">
            Upload Reels, Videos, Photos, or Text directly to Meta Graph API without external cloud storage. Times in{" "}
            {state.profile.timezone || "Asia/Dhaka"}.
          </p>
        </div>

        {/* Status banner */}
        <div className="p-4 rounded-xl bg-[#150f14] border border-white/5 flex items-center justify-between text-xs">
          <div className="flex items-center gap-3">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse"></span>
            <span className="font-semibold text-white">Meta Graph API v21.0: Ready</span>
          </div>
          <span className="text-neutral-400">
            Connected Pages: {state.fbPages.length}
          </span>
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

        {/* Schedule Post Form */}
        <div className="p-6 rounded-2xl bg-[#150f14] border border-white/5">
          <h2 className="text-sm font-bold text-white mb-4">Create & Publish Facebook Post</h2>

          {state.fbPages.length === 0 ? (
            <div className="p-6 rounded-xl bg-black/40 border border-white/5 text-center">
              <p className="text-xs text-neutral-400 mb-3">Connect a Facebook page first to publish or schedule posts.</p>
              <Link
                href="/app/pages"
                className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-medium text-xs transition inline-block"
              >
                Go to Page Manager
              </Link>
            </div>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handlePublishOrQueue(false);
              }}
              className="space-y-4"
            >
              {/* Select Page */}
              <div>
                <label className="block text-xs font-medium text-neutral-300 mb-1.5">1. Select Target Page</label>
                <select
                  value={selectedPageId}
                  onChange={(e) => setSelectedPageId(e.target.value)}
                  className="w-full p-3 rounded-xl bg-black/40 border border-white/10 text-xs text-white focus:outline-none focus:border-rose-500 transition"
                >
                  {state.fbPages.map((page) => (
                    <option key={page.id} value={page.id} className="bg-neutral-900 text-white">
                      {page.name} ({page.followers_count.toLocaleString()} followers)
                    </option>
                  ))}
                </select>
              </div>

              {/* Post Type Selector */}
              <div>
                <label className="block text-xs font-medium text-neutral-300 mb-1.5">2. Content Type</label>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                  {[
                    { id: "reel", label: "Facebook Reel", icon: Film },
                    { id: "video", label: "Standard Video", icon: Film },
                    { id: "photo", label: "Photo Post", icon: ImageIcon },
                    { id: "text", label: "Text Status", icon: Type },
                  ].map((t) => {
                    const Icon = t.icon;
                    const isSelected = postType === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setPostType(t.id as "reel" | "video" | "photo" | "text")}
                        className={`p-3 rounded-xl border text-xs font-medium flex items-center justify-center gap-2 transition ${
                          isSelected
                            ? "bg-rose-500/20 border-rose-500 text-rose-300"
                            : "bg-black/40 border-white/5 text-neutral-400 hover:border-white/20"
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        <span>{t.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Title & Caption */}
              {(postType === "video" || postType === "reel") && (
                <div>
                  <label className="block text-xs font-medium text-neutral-300 mb-1.5">Video Title (Optional)</label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Unbelievable trick you must see #shorts"
                    className="w-full p-3 rounded-xl bg-black/40 border border-white/10 text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-rose-500 transition"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-neutral-300 mb-1.5">Post Caption & Hashtags</label>
                <textarea
                  rows={3}
                  required
                  value={caption}
                  onChange={(e) => setCaption(e.target.value)}
                  placeholder="Write your engaging description, calls to action, and hashtags..."
                  className="w-full p-3 rounded-xl bg-black/40 border border-white/10 text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-rose-500 transition"
                ></textarea>
              </div>

              {/* Binary Media Picker (Media Library / Direct Upload / Public HTTPS URL) */}
              {postType !== "text" && (
                <div className="p-4 rounded-xl bg-black/30 border border-white/10 space-y-3">
                  <label className="block text-xs font-medium text-neutral-300">
                    3. Select Video / Photo (Uploaded directly — zero Supabase Storage used)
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
                          if (e.target.value) setLocalFile(null);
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
                        <Upload className="w-3 h-3" /> Or Pick File from Device
                      </span>
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept={postType === "photo" ? "image/*" : "video/*"}
                        onChange={(e) => void handleSelectDeviceFile(e)}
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
                          : "Choose file from computer..."}
                      </button>
                    </div>
                  </div>

                  <div>
                    <span className="block text-[11px] text-neutral-400 mb-1">
                      Or Public HTTPS Media URL (optional)
                    </span>
                    <input
                      type="url"
                      value={mediaUrl}
                      onChange={(e) => setMediaUrl(e.target.value)}
                      placeholder="https://example.com/video.mp4"
                      className="w-full p-2.5 rounded-xl bg-black/50 border border-white/10 text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-rose-500 transition"
                    />
                  </div>
                </div>
              )}

              {/* Schedule Date & Time */}
              <div>
                <label className="block text-xs font-medium text-neutral-300 mb-1.5">
                  Schedule Date & Time (Optional — Meta native scheduling requires 11 min to 29 days in the future)
                </label>
                <input
                  type="datetime-local"
                  value={scheduledAt}
                  onChange={(e) => setScheduledAt(e.target.value)}
                  className="w-full md:w-1/2 p-3 rounded-xl bg-black/40 border border-white/10 text-xs text-white focus:outline-none focus:border-rose-500 transition"
                />
              </div>

              {/* Submit Buttons */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <span className="text-xs text-neutral-400 flex items-center gap-1.5">
                  <Coins className="w-3.5 h-3.5 text-amber-400" />
                  Cost: 1 token (Balance: {state.profile.token_balance})
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="submit"
                    disabled={loading}
                    className="px-5 py-2.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-white font-semibold text-xs transition flex items-center gap-2 disabled:opacity-50"
                  >
                    <CalendarClock className="w-4 h-4" />
                    Queue / Schedule
                  </button>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => void handlePublishOrQueue(true)}
                    className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-rose-500 to-rose-600 hover:from-rose-600 hover:to-rose-700 text-white font-semibold text-xs shadow-glow-sm transition flex items-center gap-2 disabled:opacity-50"
                  >
                    {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                    {loading ? "Uploading to Facebook..." : "Publish Now"}
                  </button>
                </div>
              </div>
            </form>
          )}
        </div>

        {/* Live Queue Table */}
        <div className="p-6 rounded-2xl bg-[#150f14] border border-white/5 space-y-4">
          <h2 className="text-sm font-bold text-white">Posts & Queue ({state.queuePosts.length})</h2>

          {state.queuePosts.length === 0 ? (
            <p className="text-xs text-neutral-400 py-6 text-center">Nothing published or scheduled yet.</p>
          ) : (
            <div className="space-y-3">
              {state.queuePosts.map((post) => (
                <div
                  key={post.id}
                  className="p-4 rounded-xl bg-black/40 border border-white/5 flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-bold text-white">{post.page_name}</span>
                      <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-rose-500/10 text-rose-400 uppercase">
                        {post.post_type}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                          post.status === "published"
                            ? "bg-emerald-500/10 text-emerald-400"
                            : post.status === "failed"
                            ? "bg-rose-500/10 text-rose-400"
                            : "bg-amber-500/10 text-amber-400"
                        }`}
                      >
                        {post.status.toUpperCase()}
                      </span>
                    </div>
                    <p className="text-xs text-neutral-300 line-clamp-1">{post.caption}</p>
                    {post.error_message && (
                      <p className="text-[11px] text-rose-400">{post.error_message}</p>
                    )}
                    <p className="text-[10px] text-neutral-500 flex items-center gap-1">
                      <Clock className="w-3 h-3" /> {new Date(post.scheduled_at).toLocaleString()}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 self-end md:self-auto">
                    {post.permalink_url && (
                      <a
                        href={post.permalink_url}
                        target="_blank"
                        rel="noreferrer"
                        className="px-3 py-1.5 rounded-lg bg-blue-500/15 hover:bg-blue-500/25 text-blue-300 text-xs font-medium flex items-center gap-1"
                      >
                        <ExternalLink className="w-3 h-3" /> View
                      </a>
                    )}
                    {(post.status === "pending" || post.status === "failed") && (
                      <button
                        disabled={publishingId === post.id}
                        onClick={() => void handlePublishQueuedItem(post.id)}
                        className="px-3 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-400 border border-emerald-500/30 text-xs font-medium transition flex items-center gap-1.5 disabled:opacity-50"
                      >
                        {publishingId === post.id ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : (
                          <Send className="w-3 h-3" />
                        )}
                        Publish Now
                      </button>
                    )}
                    <button
                      onClick={() => handleDeletePost(post.id)}
                      className="p-2 rounded-lg text-neutral-500 hover:text-rose-400 hover:bg-rose-500/10 transition"
                      title="Remove from Queue"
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
