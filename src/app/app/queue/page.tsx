"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { getAppState, saveAppState, deductToken } from "@/lib/store";
import { QueuePost } from "@/lib/supabase";
import {
  CalendarClock,
  Sparkles,
  Film,
  Image as ImageIcon,
  Type,
  Plus,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Clock,
  Send,
  Coins,
} from "lucide-react";

export default function QueuePage() {
  const [state, setState] = useState(getAppState());
  const [selectedPageId, setSelectedPageId] = useState("");
  const [postType, setPostType] = useState<"reel" | "video" | "photo" | "text">("reel");
  const [title, setTitle] = useState("");
  const [caption, setCaption] = useState("");
  const [mediaUrl, setMediaUrl] = useState("");
  const [scheduledAt, setScheduledAt] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  useEffect(() => {
    const update = () => {
      const s = getAppState();
      setState(s);
      if (s.fbPages.length > 0 && !selectedPageId) {
        setSelectedPageId(s.fbPages[0].id);
      }
    };
    update();
    window.addEventListener("app_state_updated", update);
    return () => window.removeEventListener("app_state_updated", update);
  }, [selectedPageId]);

  const handleSchedulePost = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPageId) {
      setMessage({ type: "error", text: "Please connect and select a Facebook page first." });
      return;
    }
    if (!caption.trim()) {
      setMessage({ type: "error", text: "Please provide a post caption." });
      return;
    }

    // Check token balance
    const success = deductToken(1, `Scheduled ${postType} on Facebook`);
    if (!success) {
      setMessage({
        type: "error",
        text: "Insufficient tokens! You need 1 token to schedule a post. Please top up your wallet.",
      });
      return;
    }

    const currentState = getAppState();
    const selectedPage = currentState.fbPages.find((p) => p.id === selectedPageId);

    const newPost: QueuePost = {
      id: "post_" + Date.now(),
      page_id: selectedPageId,
      page_name: selectedPage?.name || "Facebook Page",
      post_type: postType,
      media_url: mediaUrl || "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4",
      title: title.trim() || undefined,
      caption: caption.trim(),
      scheduled_at: scheduledAt || new Date(Date.now() + 3600 * 1000).toISOString(),
      status: "pending",
    };

    currentState.queuePosts.unshift(newPost);
    saveAppState(currentState);

    setTitle("");
    setCaption("");
    setMediaUrl("");
    setMessage({
      type: "success",
      text: "Post queued successfully! 1 token used.",
    });
  };

  const handleDeletePost = (postId: string) => {
    const currentState = getAppState();
    currentState.queuePosts = currentState.queuePosts.filter((p) => p.id !== postId);
    saveAppState(currentState);
  };

  const handlePublishNow = (postId: string) => {
    const currentState = getAppState();
    const post = currentState.queuePosts.find((p) => p.id === postId);
    if (post) {
      post.status = "published";
      post.published_post_id = "fb_post_" + Date.now();
      saveAppState(currentState);
      setMessage({ type: "success", text: "Post published to Facebook successfully!" });
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-8 max-w-5xl">
        {/* Title */}
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            Facebook Scheduler
          </h1>
          <p className="text-xs text-neutral-400 mt-1">
            Schedule videos, photos, or text posts. Times shown in {state.profile.timezone || "Asia/Dhaka"}. 1 token per post.
          </p>
        </div>

        {/* Status banner */}
        <div className="p-4 rounded-xl bg-[#150f14] border border-white/5 flex items-center justify-between text-xs">
          <div className="flex items-center gap-3">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse"></span>
            <span className="font-semibold text-white">Scheduler: Active</span>
          </div>
          <span className="text-neutral-400">
            Pages working: {state.fbPages.length} of {state.fbPages.length}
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
          <h2 className="text-sm font-bold text-white mb-4">Create New Scheduled Post</h2>

          {state.fbPages.length === 0 ? (
            <div className="p-6 rounded-xl bg-black/40 border border-white/5 text-center">
              <p className="text-xs text-neutral-400 mb-3">Connect a Facebook page first to schedule posts.</p>
              <Link
                href="/app/pages"
                className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-medium text-xs transition inline-block"
              >
                Go to Page Manager
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSchedulePost} className="space-y-4">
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
                <div className="grid grid-cols-4 gap-2">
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
                        onClick={() => setPostType(t.id as any)}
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

              {/* Schedule Date & Time */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-neutral-300 mb-1.5">
                    Schedule Date & Time ({state.profile.timezone || "Asia/Dhaka"})
                  </label>
                  <input
                    type="datetime-local"
                    value={scheduledAt}
                    onChange={(e) => setScheduledAt(e.target.value)}
                    className="w-full p-3 rounded-xl bg-black/40 border border-white/10 text-xs text-white focus:outline-none focus:border-rose-500 transition"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-neutral-300 mb-1.5">Media Source URL</label>
                  <input
                    type="text"
                    value={mediaUrl}
                    onChange={(e) => setMediaUrl(e.target.value)}
                    placeholder="Leave empty to use sample reel or pick from Media Library"
                    className="w-full p-3 rounded-xl bg-black/40 border border-white/10 text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-rose-500 transition"
                  />
                </div>
              </div>

              {/* Submit Button */}
              <div className="flex items-center justify-between pt-2">
                <span className="text-xs text-neutral-400 flex items-center gap-1.5">
                  <Coins className="w-3.5 h-3.5 text-amber-400" />
                  Cost: 1 token (Balance: {state.profile.token_balance})
                </span>
                <button
                  type="submit"
                  disabled={loading}
                  className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-rose-500 to-rose-600 hover:from-rose-600 hover:to-rose-700 text-white font-semibold text-xs shadow-glow-sm transition flex items-center gap-2"
                >
                  <CalendarClock className="w-4 h-4" />
                  Queue Post
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Live Queue Table */}
        <div className="p-6 rounded-2xl bg-[#150f14] border border-white/5 space-y-4">
          <h2 className="text-sm font-bold text-white">Scheduled Queue ({state.queuePosts.length})</h2>

          {state.queuePosts.length === 0 ? (
            <p className="text-xs text-neutral-400 py-6 text-center">Nothing scheduled in queue yet.</p>
          ) : (
            <div className="space-y-3">
              {state.queuePosts.map((post) => (
                <div
                  key={post.id}
                  className="p-4 rounded-xl bg-black/40 border border-white/5 flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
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
                    <p className="text-[10px] text-neutral-500 flex items-center gap-1">
                      <Clock className="w-3 h-3" /> Scheduled for: {new Date(post.scheduled_at).toLocaleString()}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 self-end md:self-auto">
                    {post.status === "pending" && (
                      <button
                        onClick={() => handlePublishNow(post.id)}
                        className="px-3 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-400 border border-emerald-500/30 text-xs font-medium transition flex items-center gap-1.5"
                      >
                        <Send className="w-3 h-3" /> Publish Now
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
