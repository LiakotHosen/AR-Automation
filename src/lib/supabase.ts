import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || "";
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() || "";

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

let browserClient: SupabaseClient | null = null;

export function getSupabaseBrowserClient(): SupabaseClient | null {
  if (!isSupabaseConfigured) return null;
  if (!browserClient) {
    browserClient = createBrowserClient(supabaseUrl, supabaseAnonKey);
  }
  return browserClient;
}

export const supabase = isSupabaseConfigured
  ? createBrowserClient(supabaseUrl, supabaseAnonKey)
  : null;

export interface Profile {
  id: string;
  email: string;
  display_name: string;
  avatar_url?: string;
  role: 'individual' | 'admin';
  status?: 'active' | 'suspended';
  token_balance: number;
  storage_used: number;
  storage_limit: number;
  timezone: string;
}

export interface FbAccount {
  id: string;
  user_id: string;
  fb_user_id: string;
  name: string;
  access_token: string;
  permissions: string[];
  is_valid: boolean;
}

export interface FbPage {
  id: string;
  account_id: string;
  page_id: string;
  name: string;
  category: string;
  followers_count: number;
  access_token: string;
  picture_url?: string;
  is_connected: boolean;
}

export interface QueuePost {
  id: string;
  page_id: string;
  page_name?: string;
  post_type: 'reel' | 'video' | 'photo' | 'text';
  media_url?: string;
  media_id?: string;
  title?: string;
  caption: string;
  scheduled_at: string;
  status: 'pending' | 'processing' | 'published' | 'failed';
  published_post_id?: string;
  permalink_url?: string;
  error_message?: string;
}

export interface YtChannel {
  id: string;
  channel_id: string;
  title: string;
  thumbnail_url?: string;
  daily_quota_used: number;
  has_tokens?: boolean;
}

export interface YtPost {
  id: string;
  channel_id: string;
  channel_title?: string;
  media_url: string;
  media_id?: string;
  title: string;
  description: string;
  tags: string[];
  visibility: 'public' | 'unlisted' | 'private';
  made_for_kids?: boolean;
  scheduled_at: string;
  status: 'pending' | 'processing' | 'published' | 'failed';
  published_video_id?: string;
  error_message?: string;
}

export interface MediaFile {
  id: string;
  folder_id?: string;
  name: string;
  storage_path: string;
  url: string;
  size: number;
  mime_type: string;
  duration?: number;
  created_at: string;
}

export interface AduSource {
  id: string;
  target_page_id: string;
  target_page_name?: string;
  source_platform: 'tiktok' | 'youtube' | 'instagram' | 'facebook';
  source_identifier: string;
  watermark_enabled: boolean;
  watermark_text?: string;
  status: 'active' | 'paused';
}
