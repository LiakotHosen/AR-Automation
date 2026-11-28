"use client";

import { ReactNode, useEffect, useState } from "react";
import { Sidebar } from "./Sidebar";
import { Topbar } from "./Topbar";
import { MessageCircle, Megaphone, AlertTriangle } from "lucide-react";
import { FacebookIcon } from "@/components/icons/SocialIcons";
import { getPlatformConfig, savePlatformConfig } from "@/lib/config";
import { getAppState, saveAppState } from "@/lib/store";

interface DashboardLayoutProps {
  children: ReactNode;
}

export function DashboardLayout({ children }: DashboardLayoutProps) {
  const [config, setConfig] = useState(getPlatformConfig());
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    const update = () => setConfig(getPlatformConfig());
    window.addEventListener("platform_config_updated", update);

    // Sync live profile & platform config from Supabase backend when configured
    void (async () => {
      try {
        const [meRes, cfgRes] = await Promise.all([
          fetch("/api/auth/me"),
          fetch("/api/public/config"),
        ]);
        const me = await meRes.json().catch(() => null);
        if (me?.configured && me?.authenticated && me?.profile) {
          const state = getAppState();
          state.profile = { ...state.profile, ...me.profile };
          if (Array.isArray(me.tokenHistory) && me.tokenHistory.length > 0) {
            state.tokenHistory = me.tokenHistory;
          }
          saveAppState(state);
        }
        const cfg = await cfgRes.json().catch(() => null);
        if (cfg?.configured && cfg?.config) {
          savePlatformConfig(cfg.config);
        }
      } catch {
        // Non-fatal fallback to local state
      }
    })();

    return () => window.removeEventListener("platform_config_updated", update);
  }, []);

  return (
    <div className="min-h-screen bg-[#0d090c] text-neutral-100 flex">
      {/* Responsive Left Sidebar */}
      <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <Topbar onMenuClick={() => setSidebarOpen(true)} />
        <main className="flex-1 md:ml-64 p-4 sm:p-6 md:p-8 overflow-y-auto max-w-7xl w-full">
          {config.maintenanceMode && (
            <div className="mb-5 px-4 py-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs flex items-center gap-2.5">
              <AlertTriangle className="w-4 h-4 shrink-0 text-amber-400" />
              <span>Platform is currently in Maintenance Mode. New scheduled queue jobs may be delayed.</span>
            </div>
          )}
          {config.announcement?.trim() && (
            <div className="mb-5 px-4 py-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-200 text-xs flex items-center gap-2.5">
              <Megaphone className="w-4 h-4 shrink-0 text-rose-400" />
              <span>{config.announcement}</span>
            </div>
          )}
          {children}
        </main>
      </div>

      {/* Floating Support & Community Icons */}
      <div className="fixed bottom-6 right-6 z-50 flex flex-col gap-3">
        <a
          href={config.supportFacebookUrl}
          target="_blank"
          rel="noreferrer"
          aria-label="Facebook Page"
          className="w-11 h-11 rounded-full bg-[#1877f2] hover:bg-[#166fe5] text-white flex items-center justify-center shadow-lg transition transform hover:scale-110"
        >
          <FacebookIcon className="w-5 h-5 fill-white" />
        </a>

        <a
          href={`https://wa.me/${config.supportWhatsApp}?text=Hi%2C%20I%20need%20support%20with%20${encodeURIComponent(config.brandName)}.`}
          target="_blank"
          rel="noreferrer"
          aria-label="Chat on WhatsApp"
          className="w-11 h-11 rounded-full bg-[#25d366] hover:bg-[#20ba5a] text-white flex items-center justify-center shadow-lg transition transform hover:scale-110"
        >
          <MessageCircle className="w-5 h-5 fill-white" />
        </a>
      </div>
    </div>
  );
}
