"use client";

import { useState } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import {
  Megaphone,
  Plus,
  CheckCircle2,
  X,
} from "lucide-react";

interface Campaign {
  id: string;
  name: string;
  status: "Active" | "Paused";
  budgetNum: number;
  spent: string;
  reach: string;
  clicks: string;
}

export default function AdsManagerPage() {
  const [campaigns, setCampaigns] = useState<Campaign[]>([
    {
      id: "ad_1",
      name: "Viral Reels Follower Boost",
      status: "Active",
      budgetNum: 5,
      spent: "$14.20",
      reach: "38,400",
      clicks: "1,240",
    },
  ]);
  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState("");
  const [newBudget, setNewBudget] = useState(10);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editBudgetVal, setEditBudgetVal] = useState(5);
  const [notice, setNotice] = useState<string | null>(null);

  const flash = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 3000);
  };

  const handleCreateCampaign = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setCampaigns((prev) => [
      {
        id: "ad_" + Date.now(),
        name: newName.trim(),
        status: "Active",
        budgetNum: Math.max(1, newBudget),
        spent: "$0.00",
        reach: "0",
        clicks: "0",
      },
      ...prev,
    ]);
    setNewName("");
    setNewBudget(10);
    setShowCreate(false);
    flash("Boost campaign created and queued for Meta Marketing API.");
  };

  const handleToggleStatus = (id: string) => {
    setCampaigns((prev) =>
      prev.map((c) =>
        c.id === id
          ? { ...c, status: c.status === "Active" ? "Paused" : "Active" }
          : c
      )
    );
  };

  const handleSaveBudget = (id: string) => {
    setCampaigns((prev) =>
      prev.map((c) =>
        c.id === id ? { ...c, budgetNum: Math.max(1, editBudgetVal) } : c
      )
    );
    setEditingId(null);
    flash("Daily budget updated.");
  };

  return (
    <DashboardLayout>
      <div className="space-y-8 max-w-5xl">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-white flex items-center gap-2">
              <Megaphone className="w-6 h-6 text-rose-500" />
              Boost & Ads Manager
            </h1>
            <p className="text-xs text-neutral-400 mt-1">
              Create and automate high-ROI Meta Facebook ad campaigns and reel boosts straight from your dashboard.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowCreate(true)}
            className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-rose-500 to-rose-600 hover:from-rose-600 hover:to-rose-700 text-white font-semibold text-xs shadow-glow-sm transition flex items-center gap-2 self-start md:self-auto"
          >
            <Plus className="w-4 h-4" />
            Create Boost Campaign
          </button>
        </div>

        {notice && (
          <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{notice}</span>
          </div>
        )}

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
          <h2 className="text-sm font-bold text-white">Active Ad Campaigns ({campaigns.length})</h2>

          <div className="space-y-3">
            {campaigns.map((camp) => (
              <div
                key={camp.id}
                className="p-4 rounded-xl bg-black/40 border border-white/5 flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-white">{camp.name}</span>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                        camp.status === "Active"
                          ? "bg-emerald-500/20 text-emerald-400"
                          : "bg-amber-500/20 text-amber-300"
                      }`}
                    >
                      {camp.status}
                    </span>
                  </div>
                  <p className="text-[11px] text-neutral-400 mt-1">
                    Daily Budget: ${camp.budgetNum.toFixed(2)}/day • Spent: {camp.spent} • Reach: {camp.reach} • Clicks: {camp.clicks}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  {editingId === camp.id ? (
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        min={1}
                        value={editBudgetVal}
                        onChange={(e) => setEditBudgetVal(Number(e.target.value))}
                        className="w-20 px-2 py-1 rounded-lg bg-black/60 border border-white/15 text-xs text-white"
                      />
                      <button
                        type="button"
                        onClick={() => handleSaveBudget(camp.id)}
                        className="px-3 py-1 rounded-lg bg-emerald-600 text-white text-xs font-semibold"
                      >
                        Save
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(camp.id);
                        setEditBudgetVal(camp.budgetNum);
                      }}
                      className="px-3 py-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] text-xs text-white transition"
                    >
                      Edit Budget
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => handleToggleStatus(camp.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs border transition ${
                      camp.status === "Active"
                        ? "bg-rose-600/20 text-rose-300 border-rose-500/30 hover:bg-rose-600/30"
                        : "bg-emerald-600/20 text-emerald-300 border-emerald-500/30 hover:bg-emerald-600/30"
                    }`}
                  >
                    {camp.status === "Active" ? "Pause" : "Resume"}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Modal: Create Campaign */}
        {showCreate && (
          <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
            <form
              onSubmit={handleCreateCampaign}
              className="w-full max-w-md p-6 rounded-2xl bg-[#150f14] border border-white/10 space-y-4"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-white">New Boost Campaign</h3>
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="text-neutral-400 hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div>
                <label className="block text-xs text-neutral-300 mb-1">Campaign Name</label>
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g. Viral AI Clips Promotion"
                  className="w-full p-2.5 rounded-xl bg-black/40 border border-white/10 text-xs text-white focus:outline-none focus:border-rose-500"
                />
              </div>
              <div>
                <label className="block text-xs text-neutral-300 mb-1">Daily Budget (USD)</label>
                <input
                  type="number"
                  min={1}
                  required
                  value={newBudget}
                  onChange={(e) => setNewBudget(Number(e.target.value))}
                  className="w-full p-2.5 rounded-xl bg-black/40 border border-white/10 text-xs text-white focus:outline-none focus:border-rose-500"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="px-4 py-2 rounded-xl text-xs text-neutral-400 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold"
                >
                  Launch Campaign
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
