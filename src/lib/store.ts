"use client";

import { Profile, FbAccount, FbPage, QueuePost, YtChannel, YtPost, MediaFile, AduSource } from "./supabase";

const STORAGE_KEY = "ai_automation_app_state";

export interface UserApiKeys {
  elevenlabs_api_key?: string;
  youtube_api_key?: string;
  google_client_id?: string;
  google_client_secret?: string;
  copyright_api_key?: string;
  fb_app_id?: string;
  fb_app_secret?: string;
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
    return JSON.parse(raw);
  } catch {
    return DEFAULT_STATE;
  }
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
