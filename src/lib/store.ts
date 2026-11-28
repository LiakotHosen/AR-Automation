"use client";

import { Profile, FbAccount, FbPage, QueuePost, YtChannel, YtPost, MediaFile, AduSource } from "./supabase";

const STORAGE_KEY = "ai_automation_app_state";

export interface GeminiKeyEntry {
  key: string;
  masked: string;
  status: "ok" | "limit" | "bad";
  message?: string;
}

export interface UserApiKeys {
  elevenlabs_api_key?: string;
  youtube_api_key?: string;
  google_client_id?: string;
  google_client_secret?: string;
  copyright_api_key?: string;
  fb_app_id?: string;
  fb_app_secret?: string;
  gemini_api_key?: string;
  gemini_keys?: GeminiKeyEntry[];
}

export interface AppState {
  profile: Profile;
  fbAccounts: FbAccount[];
  fbPages: FbPage[];
  queuePosts: QueuePost[];
  ytChannels: YtChannel[];
  ytPosts: YtPost[];
  mediaFiles: MediaFile[];
  aduSources: AduSource[];
  apiKeys: UserApiKeys;
  tokenHistory: Array<{
    id: string;
    amount: number;
    action: string;
    description: string;
    date: string;
  }>;
}

const DEFAULT_STATE: AppState = {
  profile: {
    id: "usr_1001",
    email: "hosenmdliakot@gmail.com",
    display_name: "hosenmdliakot",
    role: "individual",
    token_balance: 20,
    storage_used: 0,
    storage_limit: 10737418240, // 10 GB
    timezone: "Asia/Dhaka",
  },
  fbAccounts: [],
  fbPages: [],
  queuePosts: [],
  ytChannels: [],
  ytPosts: [],
  mediaFiles: [],
  aduSources: [],
  apiKeys: {},
  tokenHistory: [
    {
      id: "th_01",
      amount: 20,
      action: "welcome_bonus",
      description: "Welcome bonus",
      date: new Date().toLocaleDateString(),
    },
  ],
};

export function getAppState(): AppState {
  if (typeof window === "undefined") return DEFAULT_STATE;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(DEFAULT_STATE));
      return DEFAULT_STATE;
    }
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_STATE,
      ...parsed,
      profile: { ...DEFAULT_STATE.profile, ...(parsed.profile || {}) },
      apiKeys: { ...DEFAULT_STATE.apiKeys, ...(parsed.apiKeys || {}) },
      fbAccounts: parsed.fbAccounts ?? [],
      fbPages: parsed.fbPages ?? [],
      queuePosts: parsed.queuePosts ?? [],
      ytChannels: parsed.ytChannels ?? [],
      ytPosts: parsed.ytPosts ?? [],
      mediaFiles: parsed.mediaFiles ?? [],
      aduSources: parsed.aduSources ?? [],
      tokenHistory: parsed.tokenHistory ?? DEFAULT_STATE.tokenHistory,
    };
  } catch {
    return DEFAULT_STATE;
  }
}

export function maskApiKey(key: string): string {
  const k = key.trim();
  if (k.length <= 8) return "••••" + k.slice(-2);
  return `${k.slice(0, 4)}••••${k.slice(-4)}`;
}

export function saveAppState(state: AppState) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    window.dispatchEvent(new Event("app_state_updated"));
  } catch (err) {
    console.error("Failed to save state", err);
  }
}

export function deductToken(amount: number = 1, description: string = "Video processing / posting"): boolean {
  const state = getAppState();
  if (state.profile.token_balance < amount) {
    return false;
  }
  state.profile.token_balance -= amount;
  state.tokenHistory.unshift({
    id: "th_" + Date.now(),
    amount: -amount,
    action: "token_debit",
    description,
    date: new Date().toLocaleDateString(),
  });
  saveAppState(state);
  return true;
}

export function addTokens(amount: number, description: string = "Purchased tokens"): void {
  const state = getAppState();
  state.profile.token_balance += amount;
  state.tokenHistory.unshift({
    id: "th_" + Date.now(),
    amount: amount,
    action: "token_credit",
    description,
    date: new Date().toLocaleDateString(),
  });
  saveAppState(state);
}
