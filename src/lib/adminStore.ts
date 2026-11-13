"use client";

import { Profile } from "./supabase";

export interface AdminUser {
  id: string;
  display_name: string;
  email: string;
  role: "individual" | "admin";
  token_balance: number;
  connected_pages_count: number;
  created_at: string;
  status: "active" | "suspended";
}

export interface AdminAuditEntry {
  id: string;
  admin_name: string;
  target_user: string;
  action: "credit_tokens" | "debit_tokens" | "change_role" | "update_plan";
  amount?: number;
  note: string;
  timestamp: string;
}

const ADMIN_USERS_KEY = "ai_automation_admin_users";
const ADMIN_AUDIT_KEY = "ai_automation_admin_audit";

const INITIAL_USERS: AdminUser[] = [
  {
    id: "usr_1001",
    display_name: "hosenmdliakot",
    email: "hosenmdliakot@gmail.com",
    role: "admin", // Admin by default for the owner!
    token_balance: 20,
    connected_pages_count: 2,
    created_at: "2026-11-13",
    status: "active",
  },
  {
    id: "usr_1002",
    display_name: "John Viral Reels",
    email: "john.reels@gmail.com",
    role: "individual",
    token_balance: 850,
    connected_pages_count: 4,
    created_at: "2026-11-12",
    status: "active",
  },
  {
    id: "usr_1003",
    display_name: "Motivation Daily",
    email: "motivation.agency@outlook.com",
    role: "individual",
    token_balance: 1720,
    connected_pages_count: 8,
    created_at: "2026-11-10",
    status: "active",
  },
  {
    id: "usr_1004",
    display_name: "Gaming Highlights",
    email: "gaming.clips@yahoo.com",
    role: "individual",
    token_balance: 140,
    connected_pages_count: 1,
    created_at: "2026-11-08",
    status: "active",
  },
];

export function getAdminUsers(): AdminUser[] {
  if (typeof window === "undefined") return INITIAL_USERS;
  try {
    const raw = localStorage.getItem(ADMIN_USERS_KEY);
    if (!raw) {
      localStorage.setItem(ADMIN_USERS_KEY, JSON.stringify(INITIAL_USERS));
      return INITIAL_USERS;
    }
    return JSON.parse(raw);
  } catch {
    return INITIAL_USERS;
  }
}

export function saveAdminUsers(users: AdminUser[]): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(ADMIN_USERS_KEY, JSON.stringify(users));
  window.dispatchEvent(new Event("admin_data_updated"));
}

export function getAdminAuditLog(): AdminAuditEntry[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(ADMIN_AUDIT_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function logAdminAction(entry: Omit<AdminAuditEntry, "id" | "timestamp">): void {
  if (typeof window === "undefined") return;
  const list = getAdminAuditLog();
  list.unshift({
    ...entry,
    id: "audit_" + Date.now(),
    timestamp: new Date().toLocaleString(),
  });
  localStorage.setItem(ADMIN_AUDIT_KEY, JSON.stringify(list));
  window.dispatchEvent(new Event("admin_data_updated"));
}

export function creditUserTokens(userId: string, amount: number, note: string): boolean {
  const users = getAdminUsers();
  const user = users.find((u) => u.id === userId);
  if (!user) return false;

  user.token_balance += amount;
  saveAdminUsers(users);

  // If target is current active user, also update local app state
  try {
    const rawApp = localStorage.getItem("ai_automation_app_state");
    if (rawApp) {
      const app = JSON.parse(rawApp);
      if (app.profile.id === userId || app.profile.email === user.email) {
        app.profile.token_balance = user.token_balance;
        app.tokenHistory.unshift({
          id: "th_" + Date.now(),
          amount,
          action: "admin_credit",
          description: `Admin credited: ${note || "Manual top-up"}`,
          date: new Date().toLocaleDateString(),
        });
        localStorage.setItem("ai_automation_app_state", JSON.stringify(app));
        window.dispatchEvent(new Event("app_state_updated"));
      }
    }
  } catch (e) {
    console.error(e);
  }

  logAdminAction({
    admin_name: "SuperAdmin",
    target_user: user.email,
    action: "credit_tokens",
    amount,
    note,
  });

  return true;
}

export function debitUserTokens(userId: string, amount: number, note: string): boolean {
  const users = getAdminUsers();
  const user = users.find((u) => u.id === userId);
  if (!user) return false;

  user.token_balance = Math.max(0, user.token_balance - amount);
  saveAdminUsers(users);

  // Update app state if current user
  try {
    const rawApp = localStorage.getItem("ai_automation_app_state");
    if (rawApp) {
      const app = JSON.parse(rawApp);
      if (app.profile.id === userId || app.profile.email === user.email) {
        app.profile.token_balance = user.token_balance;
        app.tokenHistory.unshift({
          id: "th_" + Date.now(),
          amount: -amount,
          action: "admin_debit",
          description: `Admin deducted: ${note || "Adjustment"}`,
          date: new Date().toLocaleDateString(),
        });
        localStorage.setItem("ai_automation_app_state", JSON.stringify(app));
        window.dispatchEvent(new Event("app_state_updated"));
      }
    }
  } catch (e) {
    console.error(e);
  }

  logAdminAction({
    admin_name: "SuperAdmin",
    target_user: user.email,
    action: "debit_tokens",
    amount: -amount,
    note,
  });

  return true;
}

export function toggleUserRole(userId: string): void {
  const users = getAdminUsers();
  const user = users.find((u) => u.id === userId);
  if (!user) return;

  user.role = user.role === "admin" ? "individual" : "admin";
  saveAdminUsers(users);

  logAdminAction({
    admin_name: "SuperAdmin",
    target_user: user.email,
    action: "change_role",
    note: `Role changed to ${user.role}`,
  });
}
