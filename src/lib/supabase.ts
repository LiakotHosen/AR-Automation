import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://owkjaofvxnqqsckxsbtr.supabase.co";
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "sb_publishable_c5UuHptLF0g3HG58Vx7tbA_kL_mrfy9";

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

export interface Profile {
  id: string;
  email: string;
  display_name: string;
  avatar_url?: string;
  role: 'individual' | 'admin';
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
  title?: string;
  caption: string;
  scheduled_at: string;
  status: 'pending' | 'processing' | 'published' | 'failed';
  published_post_id?: string;
}

export interface YtChannel {
  id: string;
  channel_id: string;
  title: string;
  thumbnail_url?: string;
  daily_quota_used: number;
}

export interface YtPost {
  id: string;
  channel_id: string;
  media_url: string;
  title: string;
  description: string;
  tags: string[];
  visibility: 'public' | 'unlisted' | 'private';
  scheduled_at: string;
  status: 'pending' | 'processing' | 'published' | 'failed';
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
