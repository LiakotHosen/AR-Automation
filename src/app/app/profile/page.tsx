"use client";

import { useEffect, useState } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { getAppState, saveAppState } from "@/lib/store";
import { UserCircle, Camera, Lock, CheckCircle2 } from "lucide-react";

export default function ProfilePage() {
  const [state, setState] = useState(getAppState());
  const [displayName, setDisplayName] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    const s = getAppState();
    setState(s);
    setDisplayName(s.profile.display_name);
  }, []);

  const handleSaveDisplayName = (e: React.FormEvent) => {
    e.preventDefault();
    if (!displayName.trim()) return;

    const currentState = getAppState();
    currentState.profile.display_name = displayName.trim();
    saveAppState(currentState);
    setMessage("Display name updated successfully!");
    setTimeout(() => setMessage(null), 3000);
  };

  const handleUpdatePassword = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPassword || newPassword !== confirmPassword) {
      alert("Passwords do not match!");
      return;
    }

    setNewPassword("");
    setConfirmPassword("");
    setMessage("Password updated successfully!");
    setTimeout(() => setMessage(null), 3000);
  };

  const profile = state.profile;

  return (
    <DashboardLayout>
      <div className="space-y-8 max-w-3xl">
        {/* Header */}
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">My Profile</h1>
          <p className="text-xs text-neutral-400 mt-1">Your picture, name and password.</p>
        </div>

        {message && (
          <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
            <span>{message}</span>
          </div>
        )}

        {/* Display Name Card */}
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

        {/* Change Password Card */}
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
