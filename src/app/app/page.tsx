"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { getAppState } from "@/lib/store";
import {
  Coins,
  Activity,
  Users,
  CalendarClock,
  Calendar,
  CheckCircle2,
  AlertTriangle,
  HardDrive,
  ArrowRight,
} from "lucide-react";
import { FacebookIcon } from "@/components/icons/SocialIcons";

export default function OverviewPage() {
  const [state, setState] = useState(getAppState());

  useEffect(() => {
    const update = () => setState(getAppState());
    update();
    window.addEventListener("app_state_updated", update);
    return () => window.removeEventListener("app_state_updated", update);
  }, []);

  const profile = state.profile;
  const connectedPages = state.fbPages.length;
  const activePages = state.fbPages.filter((p) => p.is_connected).length;
  const queuedVideos = state.queuePosts.filter((p) => p.status === "pending").length;
  const publishedToday = state.queuePosts.filter((p) => p.status === "published").length;
  const failedUploads = state.queuePosts.filter((p) => p.status === "failed").length;

  const storageUsedMB = (profile.storage_used / (1024 * 1024)).toFixed(1);
  const storageLimitGB = (profile.storage_limit / (1024 * 1024 * 1024)).toFixed(2);
  const storagePercent = Math.min(100, (profile.storage_used / profile.storage_limit) * 100);

  return (
    <DashboardLayout>
      <div className="space-y-8">
        {/* Welcome Header */}
        <div>
          <h1 className="text-2xl md:text-3xl font-extrabold text-white flex items-center gap-2">
            Hi, {profile.display_name} <span className="inline-block animate-bounce">👋</span>
          </h1>
          <p className="text-xs text-neutral-400 mt-1">Here&apos;s what&apos;s happening across your pages.</p>
        </div>

        {/* 8 Stats Metrics Grid */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {/* 1. Token balance */}
          <Link
            href="/app/wallet"
            className="p-5 rounded-2xl bg-[#150f14] border border-white/5 hover:border-rose-500/30 transition group"
          >
            <div className="flex items-center justify-between text-neutral-400 mb-2">
              <Coins className="w-5 h-5 text-rose-400 group-hover:scale-110 transition" />
            </div>
            <p className="text-2xl font-black text-white">{profile.token_balance}</p>
            <p className="text-xs text-neutral-400 mt-0.5">Token balance</p>
          </Link>

          {/* 2. Connected pages */}
          <Link
            href="/app/pages"
            className="p-5 rounded-2xl bg-[#150f14] border border-white/5 hover:border-rose-500/30 transition group"
          >
            <div className="flex items-center justify-between text-neutral-400 mb-2">
              <FacebookIcon className="w-5 h-5 text-rose-400 group-hover:scale-110 transition" />
            </div>
            <p className="text-2xl font-black text-white">{connectedPages}</p>
            <p className="text-xs text-neutral-400 mt-0.5">Connected pages</p>
          </Link>

          {/* 3. Active pages */}
          <div className="p-5 rounded-2xl bg-[#150f14] border border-white/5">
            <div className="flex items-center justify-between text-neutral-400 mb-2">
              <Activity className="w-5 h-5 text-rose-400" />
            </div>
            <p className="text-2xl font-black text-white">{activePages}</p>
            <p className="text-xs text-neutral-400 mt-0.5">Active pages</p>
          </div>

          {/* 4. Followers */}
          <div className="p-5 rounded-2xl bg-[#150f14] border border-white/5">
            <div className="flex items-center justify-between text-neutral-400 mb-2">
              <Users className="w-5 h-5 text-neutral-400" />
            </div>
            <p className="text-xl font-bold text-neutral-300">
              {connectedPages > 0 ? "Synced" : "Not Available"}
            </p>
            <p className="text-xs text-neutral-400 mt-0.5">Followers</p>
          </div>

          {/* 5. Queued videos */}
          <Link
            href="/app/queue"
            className="p-5 rounded-2xl bg-[#150f14] border border-white/5 hover:border-rose-500/30 transition group"
          >
            <div className="flex items-center justify-between text-neutral-400 mb-2">
              <CalendarClock className="w-5 h-5 text-rose-400 group-hover:scale-110 transition" />
            </div>
            <p className="text-2xl font-black text-white">{queuedVideos}</p>
            <p className="text-xs text-neutral-400 mt-0.5">Queued videos</p>
          </Link>

          {/* 6. Scheduled today */}
          <div className="p-5 rounded-2xl bg-[#150f14] border border-white/5">
            <div className="flex items-center justify-between text-neutral-400 mb-2">
              <Calendar className="w-5 h-5 text-rose-400" />
            </div>
            <p className="text-2xl font-black text-white">{queuedVideos}</p>
            <p className="text-xs text-neutral-400 mt-0.5">Scheduled today</p>
          </div>

          {/* 7. Published today */}
          <div className="p-5 rounded-2xl bg-[#150f14] border border-white/5">
            <div className="flex items-center justify-between text-neutral-400 mb-2">
              <CheckCircle2 className="w-5 h-5 text-emerald-400" />
            </div>
            <p className="text-2xl font-black text-white">{publishedToday}</p>
            <p className="text-xs text-neutral-400 mt-0.5">Published today</p>
          </div>

          {/* 8. Failed uploads */}
          <div className="p-5 rounded-2xl bg-[#150f14] border border-white/5">
            <div className="flex items-center justify-between text-neutral-400 mb-2">
              <AlertTriangle className="w-5 h-5 text-rose-400" />
            </div>
            <p className="text-2xl font-black text-white">{failedUploads}</p>
            <p className="text-xs text-neutral-400 mt-0.5">Failed uploads</p>
          </div>
        </div>

        {/* Quick AI Studio Shortcuts */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Link
            href="/app/ai-clipper"
            className="p-5 rounded-2xl bg-gradient-to-br from-rose-950/35 to-[#150f14] border border-rose-500/25 hover:border-rose-500/50 transition flex items-center justify-between gap-4 group"
          >
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold text-white">AI Clipper</span>
                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-500/20 text-rose-300 border border-rose-500/30">
                  NEW
                </span>
              </div>
              <p className="text-xs text-neutral-400 mt-1">
                Find viral stories with Gemini AI, Hormozi yellow captions, and live VoiceFX.
              </p>
            </div>
            <ArrowRight className="w-4 h-4 text-rose-400 group-hover:translate-x-1 transition shrink-0" />
          </Link>

          <Link
            href="/app/video-editor"
            className="p-5 rounded-2xl bg-[#150f14] border border-white/5 hover:border-rose-500/30 transition flex items-center justify-between gap-4 group"
          >
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold text-white">AI Video Editor</span>
                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-white/5 text-neutral-300 border border-white/10">
                  1080p
                </span>
              </div>
              <p className="text-xs text-neutral-400 mt-1">
                Multi-track Canvas studio with Ken Burns motion, voiceovers, and face blur.
              </p>
            </div>
            <ArrowRight className="w-4 h-4 text-neutral-400 group-hover:text-rose-400 group-hover:translate-x-1 transition shrink-0" />
          </Link>
        </div>

        {/* ADU Active Pages Card */}
        <div className="p-6 rounded-2xl bg-[#150f14] border border-white/5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-bold text-white">ADU Active Pages</h2>
            <Link href="/app/adu" className="text-xs text-rose-400 font-semibold hover:underline flex items-center gap-1">
              Manage <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          {state.aduSources.length === 0 ? (
            <p className="text-xs text-neutral-400 py-3">No pages active in ADU yet.</p>
          ) : (
            <div className="space-y-2">
              {state.aduSources.map((s) => (
                <div key={s.id} className="p-3 rounded-lg bg-black/40 border border-white/5 flex items-center justify-between text-xs">
                  <span>{s.source_platform.toUpperCase()} → {s.target_page_name || "Page"}</span>
                  <span className="px-2 py-0.5 rounded text-[10px] bg-emerald-500/20 text-emerald-400">Active</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Storage Bar Card */}
        <div className="p-6 rounded-2xl bg-[#150f14] border border-white/5 space-y-3">
          <div className="flex items-center justify-between text-xs font-semibold">
            <div className="flex items-center gap-2 text-white">
              <HardDrive className="w-4 h-4 text-rose-400" />
              <span>Storage</span>
            </div>
            <span className="text-neutral-400 font-mono">
              {storageUsedMB} MB / {storageLimitGB} GB used • {(10 - Number(storageUsedMB)/1024).toFixed(2)} GB available
            </span>
          </div>
          <div className="w-full h-2 rounded-full bg-white/5 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-rose-500 to-amber-500 rounded-full transition-all duration-500"
              style={{ width: `${Math.max(1, storagePercent)}%` }}
            ></div>
          </div>
        </div>

        {/* Recent Activity Card */}
        <div className="p-6 rounded-2xl bg-[#150f14] border border-white/5">
          <h2 className="text-sm font-bold text-white mb-4">Recent activity</h2>
          {connectedPages === 0 ? (
            <p className="text-xs text-neutral-400">
              No activity yet.{" "}
              <Link href="/app/pages" className="text-rose-400 font-semibold hover:underline">
                Connect your first page.
              </Link>
            </p>
          ) : (
            <p className="text-xs text-neutral-300">
              {connectedPages} page(s) connected and monitored. Ready to schedule posts.
            </p>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}
