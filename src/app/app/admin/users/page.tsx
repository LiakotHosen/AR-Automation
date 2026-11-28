"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import {
  fetchAdminOverview,
  adminUpdateTokens,
  adminUpdateUserRoleOrStatus,
  AdminUser,
} from "@/lib/adminStore";
import {
  Search,
  Plus,
  Minus,
  Coins,
  ArrowLeft,
  CheckCircle2,
  AlertCircle,
  X,
} from "lucide-react";

export default function AdminUsersPage() {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [search, setSearch] = useState("");
  const [selectedUser, setSelectedUser] = useState<AdminUser | null>(null);
  const [creditAmount, setCreditAmount] = useState<number>(100);
  const [creditNote, setCreditNote] = useState("");
  const [actionType, setActionType] = useState<"credit" | "debit">("credit");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const loadUsers = async () => {
    const res = await fetchAdminOverview();
    setUsers(res.users);
    if (res.error) setMessage({ type: "error", text: res.error });
  };

  useEffect(() => {
    let active = true;
    const sync = async () => {
      const res = await fetchAdminOverview();
      if (!active) return;
      setUsers(res.users);
      if (res.error) setMessage({ type: "error", text: res.error });
    };
    void sync();
    const onUpdate = () => void sync();
    window.addEventListener("admin_data_updated", onUpdate);
    return () => {
      active = false;
      window.removeEventListener("admin_data_updated", onUpdate);
    };
  }, []);

  const flash = (type: "success" | "error", text: string) => {
    setMessage({ type, text });
    setTimeout(() => setMessage(null), 3500);
  };

  const filteredUsers = users.filter(
    (u) =>
      u.display_name.toLowerCase().includes(search.toLowerCase()) ||
      u.email.toLowerCase().includes(search.toLowerCase())
  );

  const handleApplyTokens = async () => {
    if (!selectedUser) return;
    if (creditAmount <= 0) {
      flash("error", "Please enter a valid token amount.");
      return;
    }

    setSaving(true);
    const res = await adminUpdateTokens({
      userId: selectedUser.id,
      action: actionType,
      amount: creditAmount,
      note: creditNote,
    });
    setSaving(false);

    if (!res.ok) {
      flash("error", res.error || "Failed to update tokens");
      return;
    }

    flash(
      "success",
      `Successfully ${actionType === "credit" ? "credited" : "debited"} ${creditAmount} tokens (${selectedUser.display_name})!`
    );
    setSelectedUser(null);
    setCreditNote("");
    await loadUsers();
  };

  const handleToggleRole = async (user: AdminUser) => {
    const nextRole = user.role === "admin" ? "individual" : "admin";
    const res = await adminUpdateUserRoleOrStatus({
      userId: user.id,
      role: nextRole,
    });
    if (!res.ok) {
      flash("error", res.error || "Failed to change role");
      return;
    }
    flash("success", `${user.display_name} role updated to ${nextRole}.`);
    await loadUsers();
  };

  const handleToggleStatus = async (user: AdminUser) => {
    const nextStatus = user.status === "suspended" ? "active" : "suspended";
    const res = await adminUpdateUserRoleOrStatus({
      userId: user.id,
      status: nextStatus,
    });
    if (!res.ok) {
      flash("error", res.error || "Failed to update status");
      return;
    }
    flash("success", `${user.display_name} is now ${nextStatus}.`);
    await loadUsers();
  };

  return (
    <DashboardLayout>
      <div className="space-y-8 max-w-6xl">
        <Link
          href="/app/admin"
          className="inline-flex items-center gap-2 text-xs text-rose-400 hover:underline"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Admin Center
        </Link>

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-white flex items-center gap-2">
              User Accounts & Token Credits
            </h1>
            <p className="text-xs text-neutral-400 mt-1">
              Directly credit tokens, manage balances, adjust roles, and suspend or activate accounts.
            </p>
          </div>

          <div className="relative w-full md:w-72">
            <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name or email..."
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-black/40 border border-white/10 text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-rose-500"
            />
          </div>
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

        <div className="p-6 rounded-2xl bg-[#150f14] border border-white/5 space-y-4">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-white/5 text-neutral-400 text-[11px] uppercase">
                <tr>
                  <th className="py-3 px-4">User Details</th>
                  <th className="py-3 px-4">Role</th>
                  <th className="py-3 px-4">Tokens</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Registered</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 text-neutral-200">
                {filteredUsers.map((user) => (
                  <tr key={user.id} className="hover:bg-white/[0.02]">
                    <td className="py-3 px-4 font-semibold text-white">
                      <div>
                        <p>{user.display_name}</p>
                        <p className="text-[10px] text-neutral-500 font-normal">{user.email}</p>
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <button
                        type="button"
                        onClick={() => void handleToggleRole(user)}
                        className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase transition ${
                          user.role === "admin"
                            ? "bg-rose-500/20 text-rose-300 border border-rose-500/30 hover:bg-rose-500/30"
                            : "bg-white/5 text-neutral-400 hover:text-white"
                        }`}
                        title="Click to toggle role between Admin and Individual"
                      >
                        {user.role}
                      </button>
                    </td>
                    <td className="py-3 px-4 font-mono font-bold text-amber-400">
                      {user.token_balance} tokens
                    </td>
                    <td className="py-3 px-4">
                      <button
                        type="button"
                        onClick={() => void handleToggleStatus(user)}
                        className={`px-2 py-0.5 rounded text-[10px] font-semibold transition ${
                          user.status === "suspended"
                            ? "bg-rose-500/20 text-rose-300 hover:bg-rose-500/30"
                            : "bg-emerald-500/20 text-emerald-400 hover:bg-emerald-500/30"
                        }`}
                        title="Click to suspend or activate user"
                      >
                        {user.status}
                      </button>
                    </td>
                    <td className="py-3 px-4 text-neutral-400">{user.created_at}</td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedUser(user);
                            setActionType("credit");
                            setCreditAmount(500);
                          }}
                          className="px-2.5 py-1 rounded-lg bg-emerald-600/20 text-emerald-300 border border-emerald-500/30 hover:bg-emerald-600/30 transition text-[11px] font-semibold flex items-center gap-1"
                        >
                          <Plus className="w-3 h-3" /> Credit
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedUser(user);
                            setActionType("debit");
                            setCreditAmount(50);
                          }}
                          className="px-2.5 py-1 rounded-lg bg-rose-600/20 text-rose-300 border border-rose-500/30 hover:bg-rose-600/30 transition text-[11px] font-semibold flex items-center gap-1"
                        >
                          <Minus className="w-3 h-3" /> Debit
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {selectedUser && (
          <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="w-full max-w-md p-6 rounded-2xl bg-[#150f14] border border-white/10 shadow-2xl space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <Coins className="w-4 h-4 text-amber-400" />
                  {actionType === "credit" ? "Credit Tokens to User" : "Debit Tokens from User"}
                </h3>
                <button
                  type="button"
                  onClick={() => setSelectedUser(null)}
                  className="text-neutral-400 hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-3 rounded-xl bg-black/40 border border-white/5 text-xs text-neutral-300">
                <p>
                  Target: <strong className="text-white">{selectedUser.display_name}</strong> ({selectedUser.email})
                </p>
                <p className="mt-1">
                  Current Balance:{" "}
                  <strong className="text-amber-400 font-mono">{selectedUser.token_balance} tokens</strong>
                </p>
              </div>

              <div>
                <label className="block text-xs font-medium text-neutral-300 mb-1">
                  Amount of Tokens ({actionType === "credit" ? "Add" : "Subtract"})
                </label>
                <input
                  type="number"
                  min={1}
                  value={creditAmount}
                  onChange={(e) => setCreditAmount(Number(e.target.value))}
                  className="w-full p-2.5 rounded-xl bg-black/40 border border-white/10 text-xs font-mono text-white focus:outline-none focus:border-rose-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-neutral-300 mb-1">
                  Admin Note / Reason
                </label>
                <input
                  type="text"
                  value={creditNote}
                  onChange={(e) => setCreditNote(e.target.value)}
                  placeholder="e.g. WhatsApp payment verification / promotional bonus"
                  className="w-full p-2.5 rounded-xl bg-black/40 border border-white/10 text-xs text-white focus:outline-none focus:border-rose-500"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSelectedUser(null)}
                  className="px-4 py-2 rounded-xl text-xs text-neutral-400 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleApplyTokens()}
                  className={`px-5 py-2 rounded-xl text-white font-semibold text-xs shadow-glow-sm transition disabled:opacity-50 ${
                    actionType === "credit"
                      ? "bg-emerald-600 hover:bg-emerald-700"
                      : "bg-rose-600 hover:bg-rose-700"
                  }`}
                >
                  {saving ? "Saving..." : `Confirm ${actionType === "credit" ? "Credit" : "Debit"}`}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
