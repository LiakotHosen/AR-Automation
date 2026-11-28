"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { getPlatformConfig, PlatformConfig } from "@/lib/config";
import { adminSavePlatformSettings } from "@/lib/adminStore";
import {
  ArrowLeft,
  CheckCircle2,
  AlertCircle,
  Bell,
  Save,
} from "lucide-react";

export default function AdminSettingsPage() {
  const [config, setConfig] = useState<PlatformConfig>(() => getPlatformConfig());
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  useEffect(() => {
    const sync = () => setConfig(getPlatformConfig());
    window.addEventListener("platform_config_updated", sync);
    return () => window.removeEventListener("platform_config_updated", sync);
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const res = await adminSavePlatformSettings(config);
    setSaving(false);

    if (!res.ok) {
      setMessage({ type: "error", text: res.error || "Failed to save settings" });
    } else {
      setMessage({
        type: "success",
        text: res.live
          ? "Global platform settings saved to Supabase database!"
          : "Global platform settings saved locally (Demo Mode)!",
      });
    }
    setTimeout(() => setMessage(null), 3500);
  };

  return (
    <DashboardLayout>
      <div className="space-y-8 max-w-4xl">
        <Link
          href="/app/admin"
          className="inline-flex items-center gap-2 text-xs text-rose-400 hover:underline"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Admin Center
        </Link>

        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            Global Platform Settings
          </h1>
          <p className="text-xs text-neutral-400 mt-1">
            Configure your official support WhatsApp number, brand links, and platform announcements.
          </p>
        </div>

        {message && (
          <div
            className={`p-4 rounded-xl border text-xs flex items-center gap-2 ${
              message.type === "success"
                ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-400"
                : "bg-rose-500/10 border-rose-500/30 text-rose-400"
            }`}
          >
            {message.type === "success" ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{message.text}</span>
          </div>
        )}

        <form onSubmit={handleSave} className="space-y-6">
          <div className="p-6 rounded-2xl bg-[#150f14] border border-white/5 space-y-4">
            <h2 className="text-sm font-bold text-white">Brand & Support Channels</h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-neutral-300 mb-1">Brand Name</label>
                <input
                  type="text"
                  value={config.brandName}
                  onChange={(e) => setConfig({ ...config, brandName: e.target.value })}
                  className="w-full p-2.5 rounded-xl bg-black/40 border border-white/10 text-xs text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-neutral-300 mb-1">Official Support Email</label>
                <input
                  type="email"
                  value={config.supportEmail}
                  onChange={(e) => setConfig({ ...config, supportEmail: e.target.value })}
                  className="w-full p-2.5 rounded-xl bg-black/40 border border-white/10 text-xs text-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-neutral-300 mb-1">
                  Support WhatsApp (Digits only for wa.me URL)
                </label>
                <input
                  type="text"
                  value={config.supportWhatsApp}
                  onChange={(e) => setConfig({ ...config, supportWhatsApp: e.target.value })}
                  placeholder="e.g. 8801700000000"
                  className="w-full p-2.5 rounded-xl bg-black/40 border border-white/10 text-xs text-white"
                />
                <p className="text-[10px] text-neutral-500 mt-1">
                  Used for floating WhatsApp button and Buy-token redirects.
                </p>
              </div>

              <div>
                <label className="block text-xs font-medium text-neutral-300 mb-1">
                  Support WhatsApp Display Text
                </label>
                <input
                  type="text"
                  value={config.supportWhatsAppDisplay}
                  onChange={(e) => setConfig({ ...config, supportWhatsAppDisplay: e.target.value })}
                  placeholder="e.g. +880 1700-000000"
                  className="w-full p-2.5 rounded-xl bg-black/40 border border-white/10 text-xs text-white"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-neutral-300 mb-1">
                Official Support Facebook Page URL
              </label>
              <input
                type="text"
                value={config.supportFacebookUrl}
                onChange={(e) => setConfig({ ...config, supportFacebookUrl: e.target.value })}
                placeholder="https://facebook.com/YourPage"
                className="w-full p-2.5 rounded-xl bg-black/40 border border-white/10 text-xs text-white"
              />
            </div>
          </div>

          <div className="p-6 rounded-2xl bg-[#150f14] border border-white/5 space-y-4">
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <Bell className="w-4 h-4 text-amber-400" /> Platform Announcement Banner
            </h2>

            <div>
              <label className="block text-xs font-medium text-neutral-300 mb-1">
                Global Notification Text (Optional)
              </label>
              <textarea
                rows={2}
                value={config.announcement || ""}
                onChange={(e) => setConfig({ ...config, announcement: e.target.value })}
                placeholder="Leave blank to disable announcement banner..."
                className="w-full p-2.5 rounded-xl bg-black/40 border border-white/10 text-xs text-white"
              ></textarea>
            </div>

            <label className="flex items-center gap-2 cursor-pointer pt-2">
              <input
                type="checkbox"
                checked={config.maintenanceMode}
                onChange={(e) => setConfig({ ...config, maintenanceMode: e.target.checked })}
                className="rounded accent-rose-500"
              />
              <span className="text-xs text-neutral-300 font-medium">
                Maintenance Mode (Only Admins can queue posts)
              </span>
            </label>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full py-3.5 rounded-xl bg-gradient-to-r from-rose-500 to-rose-600 hover:from-rose-600 hover:to-rose-700 text-white font-semibold text-xs shadow-glow-sm transition flex items-center justify-center gap-2 disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            {saving ? "Saving Settings..." : "Save Global Settings"}
          </button>
        </form>
      </div>
    </DashboardLayout>
  );
}
