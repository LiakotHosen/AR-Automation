"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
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
  X,
} from "lucide-react";
import { FacebookIcon, YoutubeIcon } from "@/components/icons/SocialIcons";
import { useEffect, useState } from "react";
import { getAppState } from "@/lib/store";
import { getPlatformConfig } from "@/lib/config";
import { getSupabaseBrowserClient, isSupabaseConfigured } from "@/lib/supabase";

const NAV_ITEMS = [
  { label: "Overview", href: "/app", icon: LayoutDashboard },
  { label: "Page Manager", href: "/app/pages", icon: FacebookIcon },
  { label: "Facebook Scheduler", href: "/app/queue", icon: CalendarClock },
  { label: "YouTube Scheduler", href: "/app/youtube", icon: YoutubeIcon },
  { label: "Media Library", href: "/app/media", icon: Film },
  { label: "AI Video Editor", href: "/app/video-editor", icon: Scissors },
  { label: "AI Clipper", href: "/app/ai-clipper", icon: Sparkles, badge: "NEW" },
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

interface SidebarProps {
  open?: boolean;
  onClose?: () => void;
}

export function Sidebar({ open = false, onClose }: SidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [profile, setProfile] = useState({ display_name: "hosenmdliakot", role: "individual" as "individual" | "admin" });
  const [config, setConfig] = useState(getPlatformConfig());

  useEffect(() => {
    const update = () => {
      const state = getAppState();
      setProfile({
        display_name: state.profile.display_name,
        role: state.profile.role,
      });
      setConfig(getPlatformConfig());
    };
    const t = window.setTimeout(update, 0);
    window.addEventListener("app_state_updated", update);
    window.addEventListener("platform_config_updated", update);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener("app_state_updated", update);
      window.removeEventListener("platform_config_updated", update);
    };
  }, []);

  const handleSignOut = async () => {
    const supabase = getSupabaseBrowserClient();
    if (supabase) {
      await supabase.auth.signOut().catch(() => undefined);
    }
    onClose?.();
    router.push("/login");
    router.refresh();
  };

  // Once Supabase is configured, only show Admin Panel to users with role === 'admin'.
  const visibleNavItems = NAV_ITEMS.filter(
    (item) =>
      item.href !== "/app/admin" ||
      !isSupabaseConfigured ||
      profile.role === "admin"
  );

  return (
    <>
      {/* Mobile Backdrop */}
      {open && (
        <div
          onClick={onClose}
          className="fixed inset-0 z-40 bg-black/70 backdrop-blur-sm md:hidden"
        />
      )}

      <aside
        className={`w-64 bg-[#120c11] border-r border-white/5 flex flex-col h-screen fixed top-0 left-0 z-50 select-none transition-transform duration-200 md:translate-x-0 ${
          open ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        {/* Brand Header */}
        <div className="h-16 flex items-center justify-between px-5 border-b border-white/5">
          <Link href="/app" onClick={onClose} className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-rose-600 via-rose-500 to-amber-500 flex items-center justify-center shadow-glow-sm">
              <Sparkles className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="font-bold text-base tracking-wide bg-gradient-to-r from-white via-rose-100 to-rose-400 bg-clip-text text-transparent">
                {config.brandName}
              </h1>
              <p className="text-[10px] text-neutral-400 tracking-wider uppercase font-medium">
                Auto-pilot suite
              </p>
            </div>
          </Link>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close menu"
            className="p-1.5 rounded-lg text-neutral-400 hover:text-white hover:bg-white/5 md:hidden"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Nav List */}
        <div className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {visibleNavItems.map((item) => {
            const Icon = item.icon;
            const isActive =
              item.href === "/app"
                ? pathname === "/app"
                : pathname === item.href || pathname.startsWith(item.href + "/");
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onClose}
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

        {/* User Footer Profile */}
        <div className="p-3 border-t border-white/5 bg-[#0e090c]/80 flex items-center justify-between">
          <Link href="/app/profile" onClick={onClose} className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-rose-600 to-amber-500 flex items-center justify-center font-bold text-xs text-white shadow-sm shrink-0">
              {profile.display_name.charAt(0).toUpperCase()}
            </div>
            <div className="overflow-hidden">
              <p className="text-xs font-semibold text-neutral-200 truncate">{profile.display_name}</p>
              <p className="text-[10px] text-neutral-400">
                {profile.role === "admin" ? "Admin" : "Individual"}
              </p>
            </div>
          </Link>
          <button
            type="button"
            onClick={() => void handleSignOut()}
            title="Sign out"
            className="p-1.5 rounded-lg text-neutral-400 hover:text-rose-400 hover:bg-rose-500/10 transition shrink-0"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </aside>
    </>
  );
}
