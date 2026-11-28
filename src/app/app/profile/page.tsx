"use client";

import { useEffect, useState } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { getAppState, saveAppState } from "@/lib/store";
import { getSupabaseBrowserClient } from "@/lib/supabase";
import { Camera, Lock, CheckCircle2, AlertCircle } from "lucide-react";

export default function ProfilePage() {
  const [state, setState] = useState(getAppState());
  const [displayName, setDisplayName] = useState(() => getAppState().profile.display_name);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  useEffect(() => {
    const sync = () => {
      const s = getAppState();
      setState(s);
      setDisplayName(s.profile.display_name);
    };
    const t = window.setTimeout(sync, 0);
    window.addEventListener("app_state_updated", sync);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener("app_state_updated", sync);
    };
  }, []);

  const flash = (type: "success" | "error", text: string) => {
    setMessage({ type, text });
    setTimeout(() => setMessage(null), 3000);
  };

  const handleSaveDisplayName = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!displayName.trim()) return;

    const currentState = getAppState();
    currentState.profile.display_name = displayName.trim();
    saveAppState(currentState);

    await fetch("/api/auth/me", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ display_name: displayName.trim() }),
    }).catch(() => undefined);

    flash("success", "Display name updated successfully!");
  };

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPassword || newPassword !== confirmPassword) {
      flash("error", "Passwords do not match!");
      return;
    }

    const supabase = getSupabaseBrowserClient();
    if (supabase) {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) {
        flash("error", error.message);
        return;
      }
    }

    setNewPassword("");
    setConfirmPassword("");
    flash("success", "Password updated successfully!");
  };

  const profile = state.profile;

  return (
    <DashboardLayout>
      <div className="space-y-8 max-w-3xl">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">My Profile</h1>
          <p className="text-xs text-neutral-400 mt-1">Your picture, name and password.</p>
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

        <div className="p-6 rounded-2xl bg-[#150f14] border border-white/5">
          <form onSubmit={handleSaveDisplayName} className="flex flex-col md:flex-row items-center gap-6">
            <div className="relative">
              <div className="w-20 h-20 rounded-full bg-gradient-to-tr from-rose-600 via-rose-500 to-amber-500 flex items-center justify-center text-2xl font-black text-white shadow-glow">
                {displayName.charAt(0).toUpperCase() || "U"}
              </div>
              <button
                type="button"
                className="absolute bottom-0 right-0 p-1.5 rounded-full bg-black/80 border border-white/20 text-white hover:text-rose-400 transition"
              >
                <Camera className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex-1 space-y-2 w-full">
              <label className="block text-xs font-medium text-neutral-400">Display name</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="flex-1 p-2.5 rounded-xl bg-black/40 border border-white/10 text-xs text-white focus:outline-none focus:border-rose-500"
                />
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold shadow-glow-sm"
                >
                  Save
                </button>
              </div>
              <p className="text-[11px] text-neutral-500">
                {profile.email} • {profile.role === "admin" ? "Administrator" : "Individual Plan"}
              </p>
            </div>
          </form>
        </div>

        <div className="p-6 rounded-2xl bg-[#150f14] border border-white/5 space-y-4">
          <div className="flex items-center gap-2 text-xs font-bold text-white">
            <Lock className="w-4 h-4 text-rose-400" />
            <span>Change password</span>
          </div>

          <form onSubmit={handleUpdatePassword} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-neutral-400 mb-1">New password</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full p-2.5 rounded-xl bg-black/40 border border-white/10 text-xs text-white focus:outline-none focus:border-rose-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-neutral-400 mb-1">Confirm new password</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full p-2.5 rounded-xl bg-black/40 border border-white/10 text-xs text-white focus:outline-none focus:border-rose-500"
                />
              </div>
            </div>

            <button
              type="submit"
              className="px-6 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold shadow-glow-sm transition"
            >
              Update password
            </button>
          </form>
        </div>
      </div>
    </DashboardLayout>
  );
}
