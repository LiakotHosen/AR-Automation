"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  CalendarClock,
  Film,
  Scissors,
  CloudDownload,
  BarChart3,
  ShieldCheck,
  Download,
  Megaphone,
  Trash2,
  Wallet,
  KeyRound,
  UserCircle,
  LogOut,
  Sparkles,
  ShieldAlert,
} from "lucide-react";
import { FacebookIcon, YoutubeIcon } from "@/components/icons/SocialIcons";
import { useEffect, useState } from "react";
import { getAppState } from "@/lib/store";
import { getPlatformConfig } from "@/lib/config";

const NAV_ITEMS = [
  { label: "Overview", href: "/app", icon: LayoutDashboard },
  { label: "Page Manager", href: "/app/pages", icon: FacebookIcon },
  { label: "Facebook Scheduler", href: "/app/queue", icon: CalendarClock },
  { label: "YouTube Scheduler", href: "/app/youtube", icon: YoutubeIcon },
  { label: "Media Library", href: "/app/media", icon: Film },
  { label: "AI Video Editor", href: "/app/video-editor", icon: Scissors, badge: "NEW" },
  { label: "Auto Download & Upload", href: "/app/adu", icon: CloudDownload },
  { label: "Insights", href: "/app/insights", icon: BarChart3 },
  { label: "Copyright Check", href: "/app/copyright-check", icon: ShieldCheck },
  { label: "Video Downloader", href: "/app/downloader", icon: Download },
  { label: "Boost & Ads Manager", href: "/app/ads", icon: Megaphone },
  { label: "Bulk Delete", href: "/app/bulk-delete", icon: Trash2 },
  { label: "Tokens & Wallet", href: "/app/wallet", icon: Wallet },
  { label: "Settings & API Keys", href: "/app/settings", icon: KeyRound },
  { label: "My Profile", href: "/app/profile", icon: UserCircle },
  { label: "Admin Panel", href: "/app/admin", icon: ShieldAlert, badge: "ADMIN" },
];

export function Sidebar() {
  const pathname = usePathname();
  const [profile, setProfile] = useState({ display_name: "hosenmdliakot", role: "Individual" });
  const [config, setConfig] = useState(getPlatformConfig());

  useEffect(() => {
    const update = () => {
      const state = getAppState();
      setProfile({
        display_name: state.profile.display_name,
        role: state.profile.role === "admin" ? "Admin" : "Individual",
      });
      setConfig(getPlatformConfig());
    };
    update();
    window.addEventListener("app_state_updated", update);
    window.addEventListener("platform_config_updated", update);
    return () => {
      window.removeEventListener("app_state_updated", update);
      window.removeEventListener("platform_config_updated", update);
    };
  }, []);

  return (
    <aside className="w-64 bg-[#120c11] border-r border-white/5 flex flex-col h-screen fixed top-0 left-0 z-40 select-none">
      {/* Brand Header */}
      <div className="h-16 flex items-center gap-3 px-5 border-b border-white/5">
        <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-rose-600 via-rose-500 to-amber-500 flex items-center justify-center shadow-glow-sm">
          <Sparkles className="w-5 h-5 text-white" />
        </div>
        <div>
          <h1 className="font-bold text-base tracking-wide bg-gradient-to-r from-white via-rose-100 to-rose-400 bg-clip-text text-transparent">
            AI Automation
          </h1>
          <p className="text-[10px] text-neutral-400 tracking-wider uppercase font-medium">Auto-pilot suite</p>
        </div>
      </div>

      {/* Nav List */}
      <div className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center justify-between px-3.5 py-2.5 rounded-lg text-xs font-medium transition-all group ${
                isActive
                  ? "bg-rose-500/15 text-rose-400 border border-rose-500/30 shadow-sm"
                  : "text-neutral-400 hover:text-neutral-200 hover:bg-white/[0.04]"
              }`}
            >
              <div className="flex items-center gap-3">
                <Icon
                  className={`w-4 h-4 transition-colors ${
                    isActive ? "text-rose-400" : "text-neutral-400 group-hover:text-rose-300"
                  }`}
                />
                <span>{item.label}</span>
              </div>
              {item.badge && (
                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-400 border border-rose-500/30">
                  {item.badge}
                </span>
              )}
            </Link>
          );
        })}
      </div>

      {/* Bottom Promo Card */}
      <div className="px-3 py-2">
        <div className="rounded-xl p-3 bg-gradient-to-br from-rose-950/40 to-neutral-900 border border-rose-500/20 relative overflow-hidden">
          <div className="flex items-center gap-2 mb-1">
            <Sparkles className="w-3.5 h-3.5 text-rose-400" />
            <span className="text-xs font-semibold text-rose-200">Free Gemini Pro Plan</span>
          </div>
          <p className="text-[10px] text-neutral-400 mb-2">Free Activation & cloud workers included.</p>
          <a
            href={`https://wa.me/${config.supportWhatsApp}?text=Hi%2C%20I%20want%20to%20activate%20my%20Free%20Gemini%20Pro%20Plan.`}
            target="_blank"
            rel="noreferrer"
            className="block text-center py-1 text-[11px] font-medium bg-rose-600/30 hover:bg-rose-600/50 text-rose-200 rounded-md border border-rose-500/30 transition"
          >
            Free Activation — download
          </a>
        </div>
      </div>

      {/* User Footer Profile */}
      <div className="p-3 border-t border-white/5 bg-[#0e090c]/80 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-rose-600 to-amber-500 flex items-center justify-center font-bold text-xs text-white shadow-sm">
            {profile.display_name.charAt(0).toUpperCase()}
          </div>
          <div className="overflow-hidden">
            <p className="text-xs font-semibold text-neutral-200 truncate">{profile.display_name}</p>
            <p className="text-[10px] text-neutral-400">{profile.role}</p>
          </div>
        </div>
        <Link
          href="/login"
          title="Sign out"
          className="p-1.5 rounded-lg text-neutral-400 hover:text-rose-400 hover:bg-rose-500/10 transition"
        >
          <LogOut className="w-4 h-4" />
        </Link>
      </div>
    </aside>
  );
}
