"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Coins, Globe, Sun, RefreshCw } from "lucide-react";
import { getAppState } from "@/lib/store";

export function Topbar() {
  const [tokens, setTokens] = useState(20);
  const [timezone, setTimezone] = useState("Asia/Dhaka");

  useEffect(() => {
    const update = () => {
      const state = getAppState();
      setTokens(state.profile.token_balance);
      setTimezone(state.profile.timezone || "Asia/Dhaka");
    };
    update();
    window.addEventListener("app_state_updated", update);
    return () => window.removeEventListener("app_state_updated", update);
  }, []);

  return (
    <header className="h-16 bg-[#120c11]/80 backdrop-blur-md border-b border-white/5 px-6 flex items-center justify-between sticky top-0 z-30 ml-64">
      {/* Left indicator */}
      <div className="flex items-center gap-3">
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
          Cloud Workers: Active
        </span>
      </div>

      {/* Right controls */}
      <div className="flex items-center gap-4">
        {/* Timezone picker */}
        <div className="flex items-center gap-2 text-xs text-neutral-400 bg-white/[0.03] px-3 py-1.5 rounded-lg border border-white/5">
          <Globe className="w-3.5 h-3.5 text-neutral-400" />
          <span className="text-[11px] text-neutral-400">Time zone:</span>
          <select
            value={timezone}
            onChange={(e) => setTimezone(e.target.value)}
            className="bg-transparent text-neutral-200 text-xs focus:outline-none cursor-pointer"
          >
            <option value="Asia/Dhaka" className="bg-neutral-900 text-white">Asia/Dhaka</option>
            <option value="Asia/Karachi" className="bg-neutral-900 text-white">Asia/Karachi</option>
            <option value="Asia/Kolkata" className="bg-neutral-900 text-white">Asia/Kolkata</option>
            <option value="Asia/Dubai" className="bg-neutral-900 text-white">Asia/Dubai</option>
            <option value="Europe/London" className="bg-neutral-900 text-white">Europe/London</option>
            <option value="America/New_York" className="bg-neutral-900 text-white">America/New_York</option>
          </select>
        </div>

        {/* Tokens pill */}
        <Link
          href="/app/wallet"
          className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-gradient-to-r from-rose-500/15 via-rose-500/10 to-amber-500/15 border border-rose-500/30 text-xs font-semibold text-rose-300 hover:border-rose-400 transition shadow-glow-sm"
        >
          <Coins className="w-4 h-4 text-amber-400" />
          <span>{tokens} tokens</span>
        </Link>
      </div>
    </header>
  );
}
