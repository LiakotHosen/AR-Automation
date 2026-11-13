"use client";

import { useState } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { getAppState } from "@/lib/store";
import {
  Megaphone,
  Plus,
  Play,
  TrendingUp,
  DollarSign,
  Users,
  Eye,
  Sparkles,
} from "lucide-react";

export default function AdsManagerPage() {
  const [state] = useState(getAppState());
  const [campaigns, setCampaigns] = useState([
    {
      id: "ad_1",
      name: "Viral Reels Follower Boost",
      status: "Active",
      budget: "$5.00/day",
      spent: "$14.20",
      reach: "38,400",
      clicks: "1,240",
    },
  ]);

  return (
    <DashboardLayout>
      <div className="space-y-8 max-w-5xl">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-white flex items-center gap-2">
              Boost & Ads Manager
            </h1>
            <p className="text-xs text-neutral-400 mt-1">
              Create and automate high-ROI Meta Facebook ad campaigns and reel boosts straight from your dashboard.
            </p>
          </div>
          <button
            onClick={() => alert("Connecting Meta Marketing API credentials...")}
            className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-rose-500 to-rose-600 hover:from-rose-600 hover:to-rose-700 text-white font-semibold text-xs shadow-glow-sm transition flex items-center gap-2 self-start md:self-auto"
          >
            <Plus className="w-4 h-4" />
            Create Boost Campaign
          </button>
        </div>

        {/* Ad Performance Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="p-5 rounded-2xl bg-[#150f14] border border-white/5">
            <p className="text-xs text-neutral-400">Total Spent</p>
            <p className="text-2xl font-black text-white mt-1">$14.20</p>
          </div>
          <div className="p-5 rounded-2xl bg-[#150f14] border border-white/5">
            <p className="text-xs text-neutral-400">Ad Impressions</p>
            <p className="text-2xl font-black text-rose-400 mt-1">42.1K</p>
          </div>
          <div className="p-5 rounded-2xl bg-[#150f14] border border-white/5">
            <p className="text-xs text-neutral-400">Link Clicks</p>
            <p className="text-2xl font-black text-amber-400 mt-1">1,240</p>
          </div>
          <div className="p-5 rounded-2xl bg-[#150f14] border border-white/5">
            <p className="text-xs text-neutral-400">Cost Per Click (CPC)</p>
            <p className="text-2xl font-black text-emerald-400 mt-1">$0.011</p>
          </div>
        </div>

        {/* Campaign List */}
        <div className="p-6 rounded-2xl bg-[#150f14] border border-white/5 space-y-4">
          <h2 className="text-sm font-bold text-white">Active Ad Campaigns</h2>

          <div className="space-y-3">
            {campaigns.map((camp) => (
              <div
                key={camp.id}
                className="p-4 rounded-xl bg-black/40 border border-white/5 flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-white">{camp.name}</span>
                    <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-500/20 text-emerald-400">
                      {camp.status}
                    </span>
                  </div>
                  <p className="text-[11px] text-neutral-400 mt-1">
                    Daily Budget: {camp.budget} • Spent: {camp.spent} • Reach: {camp.reach} • Clicks: {camp.clicks}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button className="px-3 py-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] text-xs text-white">
                    Edit Budget
                  </button>
                  <button className="px-3 py-1.5 rounded-lg bg-rose-600/20 text-rose-300 border border-rose-500/30 text-xs">
                    Pause
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
