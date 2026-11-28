"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Coins, Globe, Menu } from "lucide-react";
import { getAppState, saveAppState } from "@/lib/store";

interface TopbarProps {
  onMenuClick?: () => void;
}

export function Topbar({ onMenuClick }: TopbarProps) {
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

  const handleTimezoneChange = (tz: string) => {
    setTimezone(tz);
    const state = getAppState();
    state.profile.timezone = tz;
    saveAppState(state);
    void fetch("/api/auth/me", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ timezone: tz }),
    }).catch(() => undefined);
  };

  return (
    <header className="h-16 bg-[#120c11]/85 backdrop-blur-md border-b border-white/5 px-4 md:px-6 flex items-center justify-between sticky top-0 z-30 md:ml-64">
      {/* Left indicator & Mobile toggle */}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onMenuClick}
          aria-label="Open navigation menu"
          className="p-2 rounded-lg bg-white/[0.04] border border-white/10 text-neutral-300 hover:text-white md:hidden"
        >
          <Menu className="w-4 h-4" />
        </button>
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
          <span className="hidden sm:inline">Cloud Workers:</span> Active
        </span>
      </div>

      {/* Right controls */}
      <div className="flex items-center gap-2.5 md:gap-4">
        {/* Timezone picker */}
        <div className="hidden sm:flex items-center gap-2 text-xs text-neutral-400 bg-white/[0.03] px-3 py-1.5 rounded-lg border border-white/5">
          <Globe className="w-3.5 h-3.5 text-neutral-400" />
          <span className="text-[11px] text-neutral-400 hidden lg:inline">Time zone:</span>
          <select
            value={timezone}
            onChange={(e) => handleTimezoneChange(e.target.value)}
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
