"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import {
  fetchAdminOverview,
  AdminUser,
  AdminAuditEntry,
} from "@/lib/adminStore";
import {
  Users,
  Coins,
  DollarSign,
  Settings,
  UserCheck,
  CreditCard,
  ArrowRight,
  History,
  Database,
  AlertCircle,
} from "lucide-react";
import { FacebookIcon } from "@/components/icons/SocialIcons";

export default function AdminDashboardPage() {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [auditLogs, setAuditLogs] = useState<AdminAuditEntry[]>([]);
  const [isLiveDb, setIsLiveDb] = useState<boolean | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const load = async () => {
      const res = await fetchAdminOverview();
      setIsLiveDb(res.live);
      setUsers(res.users);
      setAuditLogs(res.auditLogs);
      setError(res.error || null);
    };
    void load();
    const onLocalUpdate = () => void load();
    window.addEventListener("admin_data_updated", onLocalUpdate);
    return () => window.removeEventListener("admin_data_updated", onLocalUpdate);
  }, []);

  const totalTokens = users.reduce((acc, u) => acc + u.token_balance, 0);
  const totalPages = users.reduce((acc, u) => acc + u.connected_pages_count, 0);
  const estimatedRevenue = users.length * 15;

  return (
    <DashboardLayout>
      <div className="space-y-8 max-w-6xl">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/20 text-rose-300 border border-rose-500/30">
                MASTER ADMIN CONTROL
              </span>
              {isLiveDb !== null && (
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold border flex items-center gap-1 ${
                    isLiveDb
                      ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
                      : "bg-amber-500/15 text-amber-300 border-amber-500/30"
                  }`}
                >
                  <Database className="w-3 h-3" />
                  {isLiveDb
                    ? "Supabase Backend Live"
                    : "Local Demo Mode (add .env.local for Supabase)"}
                </span>
              )}
            </div>
            <h1 className="text-2xl font-bold text-white mt-1.5">Admin Management Center</h1>
            <p className="text-xs text-neutral-400">
              Manage platform users, credit tokens, update pricing plans, and configure support credentials.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/app/admin/users"
              className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-semibold text-xs shadow-glow-sm transition flex items-center gap-2"
            >
              <Users className="w-4 h-4" /> Manage Users
            </Link>
            <Link
              href="/app/admin/settings"
              className="px-4 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] text-white border border-white/10 font-semibold text-xs transition flex items-center gap-2"
            >
              <Settings className="w-4 h-4" /> Global Settings
            </Link>
          </div>
        </div>

        {error && (
          <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* 4 Stats Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="p-5 rounded-2xl bg-[#150f14] border border-white/5">
            <div className="flex items-center justify-between text-neutral-400 mb-2">
              <Users className="w-5 h-5 text-rose-400" />
            </div>
            <p className="text-2xl font-black text-white">{users.length}</p>
            <p className="text-xs text-neutral-400 mt-0.5">Total Registered Users</p>
          </div>

          <div className="p-5 rounded-2xl bg-[#150f14] border border-white/5">
            <div className="flex items-center justify-between text-neutral-400 mb-2">
              <Coins className="w-5 h-5 text-amber-400" />
            </div>
            <p className="text-2xl font-black text-white">{totalTokens.toLocaleString()}</p>
            <p className="text-xs text-neutral-400 mt-0.5">Tokens in Circulation</p>
          </div>

          <div className="p-5 rounded-2xl bg-[#150f14] border border-white/5">
            <div className="flex items-center justify-between text-neutral-400 mb-2">
              <FacebookIcon className="w-5 h-5 text-[#1877f2]" />
            </div>
            <p className="text-2xl font-black text-white">{totalPages}</p>
            <p className="text-xs text-neutral-400 mt-0.5">Active Managed Pages</p>
          </div>

          <div className="p-5 rounded-2xl bg-[#150f14] border border-white/5">
            <div className="flex items-center justify-between text-neutral-400 mb-2">
              <DollarSign className="w-5 h-5 text-emerald-400" />
            </div>
            <p className="text-2xl font-black text-white">${estimatedRevenue}</p>
            <p className="text-xs text-neutral-400 mt-0.5">Est. Platform Volume</p>
          </div>
        </div>

        {/* Quick Navigation Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Link
            href="/app/admin/users"
            className="p-5 rounded-2xl bg-[#150f14] border border-white/5 hover:border-rose-500/40 transition group space-y-2"
          >
            <div className="flex items-center justify-between">
              <UserCheck className="w-6 h-6 text-rose-400 group-hover:scale-110 transition" />
              <ArrowRight className="w-4 h-4 text-neutral-500 group-hover:text-white transition" />
            </div>
            <h3 className="text-sm font-bold text-white">User Accounts & Credits</h3>
            <p className="text-xs text-neutral-400 leading-relaxed">
              Search all users, credit or debit token balance directly, and assign Administrator roles.
            </p>
          </Link>

          <Link
            href="/app/admin/pricing"
            className="p-5 rounded-2xl bg-[#150f14] border border-white/5 hover:border-rose-500/40 transition group space-y-2"
          >
            <div className="flex items-center justify-between">
              <CreditCard className="w-6 h-6 text-amber-400 group-hover:scale-110 transition" />
              <ArrowRight className="w-4 h-4 text-neutral-500 group-hover:text-white transition" />
            </div>
            <h3 className="text-sm font-bold text-white">Pricing & Plans Manager</h3>
            <p className="text-xs text-neutral-400 leading-relaxed">
              Modify the prices of Basic ($5), Pro ($10), and Ultra Pro ($20) plans and token bundles.
            </p>
          </Link>

          <Link
            href="/app/admin/settings"
            className="p-5 rounded-2xl bg-[#150f14] border border-white/5 hover:border-rose-500/40 transition group space-y-2"
          >
            <div className="flex items-center justify-between">
              <Settings className="w-6 h-6 text-emerald-400 group-hover:scale-110 transition" />
              <ArrowRight className="w-4 h-4 text-neutral-500 group-hover:text-white transition" />
            </div>
            <h3 className="text-sm font-bold text-white">Platform Settings & Links</h3>
            <p className="text-xs text-neutral-400 leading-relaxed">
              Configure your official support WhatsApp phone number, Facebook link, and announcements.
            </p>
          </Link>
        </div>

        {/* User Accounts Overview Table */}
        <div className="p-6 rounded-2xl bg-[#150f14] border border-white/5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-white">Recent Users ({users.length})</h2>
            <Link href="/app/admin/users" className="text-xs text-rose-400 font-semibold hover:underline">
              View All Users →
            </Link>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-white/5 text-neutral-400 text-[11px] uppercase">
                <tr>
                  <th className="py-3 px-4">User</th>
                  <th className="py-3 px-4">Role</th>
                  <th className="py-3 px-4">Token Balance</th>
                  <th className="py-3 px-4">Pages</th>
                  <th className="py-3 px-4">Joined</th>
                  <th className="py-3 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 text-neutral-200">
                {users.slice(0, 5).map((user) => (
                  <tr key={user.id} className="hover:bg-white/[0.02]">
                    <td className="py-3 px-4 font-semibold text-white">
                      <div>
                        <p>{user.display_name}</p>
                        <p className="text-[10px] text-neutral-500 font-normal">{user.email}</p>
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                          user.role === "admin"
                            ? "bg-rose-500/20 text-rose-300 border border-rose-500/30"
                            : "bg-white/5 text-neutral-400"
                        }`}
                      >
                        {user.role}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-mono font-bold text-amber-400">
                      {user.token_balance} tokens
                    </td>
                    <td className="py-3 px-4">{user.connected_pages_count}</td>
                    <td className="py-3 px-4 text-neutral-400">{user.created_at}</td>
                    <td className="py-3 px-4">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                          user.status === "suspended"
                            ? "bg-rose-500/20 text-rose-300"
                            : "bg-emerald-500/20 text-emerald-400"
                        }`}
                      >
                        {user.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Audit Trail */}
        {auditLogs.length > 0 && (
          <div className="p-6 rounded-2xl bg-[#150f14] border border-white/5 space-y-4">
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <History className="w-4 h-4 text-rose-400" /> Admin Audit Trail
            </h2>
            <div className="space-y-2">
              {auditLogs.slice(0, 5).map((log) => (
                <div
                  key={log.id}
                  className="p-3 rounded-xl bg-black/40 border border-white/5 flex items-center justify-between text-xs"
                >
                  <div>
                    <span className="font-bold text-white">{log.action.replace("_", " ").toUpperCase()}</span>
                    <span className="text-neutral-400"> on </span>
                    <span className="text-rose-300">{log.target_user}</span>
                    <p className="text-[11px] text-neutral-400 mt-0.5">{log.note}</p>
                  </div>
                  <span className="text-[10px] text-neutral-500 font-mono">{log.timestamp}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
