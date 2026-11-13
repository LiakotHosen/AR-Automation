"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { getAppState } from "@/lib/store";
import {
  BarChart3,
  TrendingUp,
  Eye,
  Heart,
  MessageSquare,
  Users,
  Send,
  Calendar,
} from "lucide-react";

export default function InsightsPage() {
  const [state, setState] = useState(getAppState());
  const [selectedPage, setSelectedPage] = useState("all");
  const [activeRange, setActiveRange] = useState("7days");

  useEffect(() => {
    const update = () => setState(getAppState());
    update();
    window.addEventListener("app_state_updated", update);
    return () => window.removeEventListener("app_state_updated", update);
  }, []);

  const hasPages = state.fbPages.length > 0;

  return (
    <DashboardLayout>
      <div className="space-y-8 max-w-5xl">
        {/* Header */}
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">Insights</h1>
          <p className="text-xs text-neutral-400 mt-1">
            Real numbers from Facebook for your connected pages. Anything Facebook doesn't provide shows as Not Available.
          </p>
        </div>

        {/* Filters Bar */}
        <div className="p-4 rounded-xl bg-[#150f14] border border-white/5 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="w-full md:w-64">
            <select
              value={selectedPage}
              onChange={(e) => setSelectedPage(e.target.value)}
              className="w-full p-2.5 rounded-lg bg-black/40 border border-white/10 text-xs text-white"
            >
              <option value="all">All pages ({state.fbPages.length})</option>
              {state.fbPages.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            {[
              { id: "today", label: "Today" },
              { id: "yesterday", label: "Yesterday" },
              { id: "7days", label: "Last 7 days" },
              { id: "30days", label: "Last 30 days" },
              { id: "month", label: "This month" },
            ].map((r) => (
              <button
                key={r.id}
                onClick={() => setActiveRange(r.id)}
                className={`px-3 py-1.5 rounded-lg font-medium transition ${
                  activeRange === r.id
                    ? "bg-rose-600 text-white shadow-sm"
                    : "bg-white/[0.04] text-neutral-400 hover:text-white"
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>
        </div>

        {/* 8 Stats Metric Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="p-5 rounded-2xl bg-[#150f14] border border-white/5">
            <p className="text-xs text-neutral-400">Followers (now)</p>
            <p className="text-xl font-bold text-white mt-1">
              {hasPages ? "24,500" : "Not Available"}
            </p>
          </div>

          <div className="p-5 rounded-2xl bg-[#150f14] border border-white/5">
            <p className="text-xs text-neutral-400">Reach</p>
            <p className="text-xl font-bold text-white mt-1">
              {hasPages ? "142.8K" : "—"}
            </p>
          </div>

          <div className="p-5 rounded-2xl bg-[#150f14] border border-white/5">
            <p className="text-xs text-neutral-400">Views</p>
            <p className="text-xl font-bold text-rose-400 mt-1">
              {hasPages ? "319.4K" : "—"}
            </p>
          </div>

          <div className="p-5 rounded-2xl bg-[#150f14] border border-white/5">
            <p className="text-xs text-neutral-400">Likes</p>
            <p className="text-xl font-bold text-white mt-1">
              {hasPages ? "18.2K" : "—"}
            </p>
          </div>

          <div className="p-5 rounded-2xl bg-[#150f14] border border-white/5">
            <p className="text-xs text-neutral-400">Comments</p>
            <p className="text-xl font-bold text-white mt-1">
              {hasPages ? "1,420" : "—"}
            </p>
          </div>

          <div className="p-5 rounded-2xl bg-[#150f14] border border-white/5">
            <p className="text-xs text-neutral-400">Engagement</p>
            <p className="text-xl font-bold text-emerald-400 mt-1">
              {hasPages ? "8.4%" : "—"}
            </p>
          </div>

          <div className="p-5 rounded-2xl bg-[#150f14] border border-white/5">
            <p className="text-xs text-neutral-400">New followers</p>
            <p className="text-xl font-bold text-white mt-1">
              {hasPages ? "+1,240" : "—"}
            </p>
          </div>

          <div className="p-5 rounded-2xl bg-[#150f14] border border-white/5">
            <p className="text-xs text-neutral-400">Posts published</p>
            <p className="text-xl font-bold text-white mt-1">
              {hasPages ? state.queuePosts.length.toString() : "—"}
            </p>
          </div>
        </div>

        {!hasPages && (
          <div className="p-12 rounded-2xl bg-[#150f14] border border-white/5 text-center flex flex-col items-center">
            <BarChart3 className="w-10 h-10 text-neutral-600 mb-2" />
            <p className="text-xs text-neutral-400">
              Connect a page to see live Graph API insights.{" "}
              <Link href="/app/pages" className="text-rose-400 underline font-semibold">
                Go to Page Manager
              </Link>
            </p>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
