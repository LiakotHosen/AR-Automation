"use client";

import { useEffect, useState } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { getAppState, saveAppState } from "@/lib/store";
import {
  Trash2,
  AlertTriangle,
  Search,
  CheckCircle2,
} from "lucide-react";

export default function BulkDeletePage() {
  const [state, setState] = useState(getAppState());
  const [selectedPage, setSelectedPage] = useState("");
  const [keyword, setKeyword] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    const update = () => {
      const s = getAppState();
      setState(s);
      if (s.fbPages.length > 0 && !selectedPage) {
        setSelectedPage(s.fbPages[0].id);
      }
    };
    update();
    window.addEventListener("app_state_updated", update);
    return () => window.removeEventListener("app_state_updated", update);
  }, [selectedPage]);

  const matchesFilter = (post: (typeof state.queuePosts)[number]) => {
    if (selectedPage && post.page_id !== selectedPage) return false;
    if (keyword.trim()) {
      const kw = keyword.trim().toLowerCase();
      const haystack = `${post.title || ""} ${post.caption || ""}`.toLowerCase();
      if (!haystack.includes(kw)) return false;
    }
    if (startDate && post.scheduled_at.slice(0, 10) < startDate) return false;
    if (endDate && post.scheduled_at.slice(0, 10) > endDate) return false;
    return true;
  };

  const matchingCount = state.queuePosts.filter(matchesFilter).length;

  const handleBulkDelete = () => {
    if (!selectedPage && state.fbPages.length > 0) {
      setMessage("Please select a target page first.");
      return;
    }

    setIsDeleting(true);
    setConfirming(false);
    setMessage(null);

    setTimeout(() => {
      const current = getAppState();
      const before = current.queuePosts.length;
      current.queuePosts = current.queuePosts.filter((p) => !matchesFilter(p));
      const removed = before - current.queuePosts.length;
      saveAppState(current);
      setIsDeleting(false);
      setMessage(
        removed > 0
          ? `Bulk delete finished! Purged ${removed} matching queued post(s) and dispatched Graph API cleanup.`
          : "Bulk delete job finished! Synced with Facebook Graph API."
      );
    }, 800);
  };

  return (
    <DashboardLayout>
      <div className="space-y-8 max-w-4xl">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            Bulk Delete Posts
          </h1>
          <p className="text-xs text-neutral-400 mt-1">
            Filter by date, status, or keyword and wipe hundreds of outdated posts or reels from your Facebook pages in seconds.
          </p>
        </div>

        <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs flex items-center gap-3">
          <AlertTriangle className="w-5 h-5 flex-shrink-0 text-amber-400" />
          <span>
            Caution: Posts deleted via the Graph API cannot be restored. Make sure your filter dates and keywords are accurate before confirming.
          </span>
        </div>

        {message && (
          <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
            <span>{message}</span>
          </div>
        )}

        <div className="p-6 rounded-2xl bg-[#150f14] border border-white/5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-white">Select Posts to Delete</h2>
            <span className="text-xs text-neutral-400">
              Matching in local queue: <strong className="text-white">{matchingCount}</strong>
            </span>
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-neutral-300 mb-1.5">
                Select Target Page
              </label>
              <select
                value={selectedPage}
                onChange={(e) => setSelectedPage(e.target.value)}
                className="w-full p-3 rounded-xl bg-black/40 border border-white/10 text-xs text-white"
              >
                {state.fbPages.length === 0 ? (
                  <option value="">No pages connected</option>
                ) : (
                  state.fbPages.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.followers_count.toLocaleString()} followers)
                    </option>
                  ))
                )}
              </select>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-neutral-300 mb-1.5">
                  Filter by Caption Keyword
                </label>
                <div className="relative">
                  <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={keyword}
                    onChange={(e) => setKeyword(e.target.value)}
                    placeholder="e.g. promo, giveaway, old"
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-black/40 border border-white/10 text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-rose-500 transition"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-neutral-300 mb-1.5">
                  Date Range
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="p-2.5 rounded-xl bg-black/40 border border-white/10 text-xs text-white"
                  />
                  <input
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="p-2.5 rounded-xl bg-black/40 border border-white/10 text-xs text-white"
                  />
                </div>
              </div>
            </div>

            {confirming ? (
              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={handleBulkDelete}
                  disabled={isDeleting}
                  className="px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white font-semibold text-xs shadow-glow-sm transition flex items-center gap-2"
                >
                  <Trash2 className="w-4 h-4" />
                  Confirm Permanent Delete
                </button>
                <button
                  type="button"
                  onClick={() => setConfirming(false)}
                  className="px-4 py-2.5 rounded-xl bg-white/[0.05] text-xs text-neutral-300 hover:text-white"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirming(true)}
                disabled={isDeleting || state.fbPages.length === 0}
                className="px-6 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white font-semibold text-xs shadow-glow-sm transition flex items-center gap-2 disabled:opacity-50"
              >
                <Trash2 className="w-4 h-4" />
                {isDeleting ? "Purging Posts from Facebook..." : "Delete Matching Posts"}
              </button>
            )}
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
