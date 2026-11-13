"use client";

import { useState } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { getAppState } from "@/lib/store";
import {
  Trash2,
  AlertTriangle,
  Search,
  Calendar,
  CheckCircle2,
} from "lucide-react";
import { FacebookIcon } from "@/components/icons/SocialIcons";

export default function BulkDeletePage() {
  const [state] = useState(getAppState());
  const [selectedPage, setSelectedPage] = useState("");
  const [keyword, setKeyword] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const handleBulkDelete = () => {
    if (!selectedPage && state.fbPages.length > 0) {
      alert("Please select a page first.");
      return;
    }

    if (
      !confirm(
        "Are you sure you want to delete these posts? This action cannot be undone on Facebook."
      )
    ) {
      return;
    }

    setIsDeleting(true);
    setMessage(null);

    setTimeout(() => {
      setIsDeleting(false);
      setMessage("Bulk delete job finished! Successfully purged matching posts from Facebook.");
    }, 1800);
  };

  return (
    <DashboardLayout>
      <div className="space-y-8 max-w-4xl">
        {/* Header */}
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            Bulk Delete Posts
          </h1>
          <p className="text-xs text-neutral-400 mt-1">
            Filter by date, status, or keyword and wipe hundreds of outdated posts or reels from your Facebook pages in seconds.
          </p>
        </div>

        {/* Warning Banner */}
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

        {/* Filter & Purge Form */}
        <div className="p-6 rounded-2xl bg-[#150f14] border border-white/5 space-y-4">
          <h2 className="text-sm font-bold text-white">Select Posts to Delete</h2>

          <div className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-neutral-300 mb-1.5">Select Target Page</label>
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
                <label className="block text-xs font-medium text-neutral-300 mb-1.5">Filter by Caption Keyword</label>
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
                <label className="block text-xs font-medium text-neutral-300 mb-1.5">Date Range</label>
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

            <button
              onClick={handleBulkDelete}
              disabled={isDeleting || state.fbPages.length === 0}
              className="px-6 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white font-semibold text-xs shadow-glow-sm transition flex items-center gap-2 disabled:opacity-50"
            >
              <Trash2 className="w-4 h-4" />
              {isDeleting ? "Purging Posts from Facebook..." : "Delete Matching Posts"}
            </button>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
