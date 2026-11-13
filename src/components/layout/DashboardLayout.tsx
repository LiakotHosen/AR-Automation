"use client";

import { ReactNode, useEffect, useState } from "react";
import { Sidebar } from "./Sidebar";
import { Topbar } from "./Topbar";
import { MessageCircle } from "lucide-react";
import { FacebookIcon } from "@/components/icons/SocialIcons";
import { getPlatformConfig } from "@/lib/config";

interface DashboardLayoutProps {
  children: ReactNode;
}

export function DashboardLayout({ children }: DashboardLayoutProps) {
  const [config, setConfig] = useState(getPlatformConfig());

  useEffect(() => {
    const update = () => setConfig(getPlatformConfig());
    window.addEventListener("platform_config_updated", update);
    return () => window.removeEventListener("platform_config_updated", update);
  }, []);

  return (
    <div className="min-h-screen bg-[#0d090c] text-neutral-100 flex">
      {/* Persistent Left Sidebar */}
      <Sidebar />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <Topbar />
        <main className="flex-1 ml-64 p-8 overflow-y-auto max-w-7xl">
          {children}
        </main>
      </div>

      {/* Floating Support & Community Icons */}
      <div className="fixed bottom-6 right-6 z-50 flex flex-col gap-3">
        {/* Facebook Link */}
        <a
          href={config.supportFacebookUrl}
          target="_blank"
          rel="noreferrer"
          aria-label="Facebook Page"
          className="w-12 h-12 rounded-full bg-[#1877f2] hover:bg-[#166fe5] text-white flex items-center justify-center shadow-lg transition transform hover:scale-110"
        >
          <FacebookIcon className="w-6 h-6 fill-white" />
        </a>

        {/* WhatsApp Link */}
        <a
          href={`https://wa.me/${config.supportWhatsApp}?text=Hi%2C%20I%20need%20support%20with%20AI%20Automation.`}
          target="_blank"
          rel="noreferrer"
          aria-label="Chat on WhatsApp"
          className="w-12 h-12 rounded-full bg-[#25d366] hover:bg-[#20ba5a] text-white flex items-center justify-center shadow-lg transition transform hover:scale-110"
        >
          <MessageCircle className="w-6 h-6 fill-white" />
        </a>
      </div>
    </div>
  );
}
