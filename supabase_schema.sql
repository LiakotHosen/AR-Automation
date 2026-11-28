-- ========================================================
-- AI Automation - Master Database Schema for Supabase PostgreSQL
-- ========================================================

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. User Profiles
CREATE TABLE IF NOT EXISTS public.profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    email TEXT UNIQUE NOT NULL,
    display_name TEXT DEFAULT 'User',
    avatar_url TEXT,
    role TEXT DEFAULT 'individual' CHECK (role IN ('individual', 'admin')),
    status TEXT DEFAULT 'active' CHECK (status IN ('active', 'suspended')),
    token_balance INTEGER DEFAULT 20,
    storage_used BIGINT DEFAULT 0,
    storage_limit BIGINT DEFAULT 10737418240, -- 10 GB in bytes
    timezone TEXT DEFAULT 'Asia/Dhaka',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Facebook Connected Accounts
CREATE TABLE IF NOT EXISTS public.fb_accounts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    fb_user_id TEXT NOT NULL,
    name TEXT,
    access_token TEXT NOT NULL,
    permissions TEXT[] DEFAULT '{}',
    is_valid BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Facebook Managed Pages
CREATE TABLE IF NOT EXISTS public.fb_pages (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    account_id UUID NOT NULL REFERENCES public.fb_accounts(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    page_id TEXT NOT NULL,
    name TEXT NOT NULL,
    category TEXT,
    followers_count INTEGER DEFAULT 0,
    access_token TEXT NOT NULL,
    picture_url TEXT,
    is_connected BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(user_id, page_id)
);

-- 4. Page Posting Schedules
CREATE TABLE IF NOT EXISTS public.page_schedules (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    page_id UUID NOT NULL REFERENCES public.fb_pages(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    posting_times TEXT[] DEFAULT ARRAY['09:00', '13:00', '18:00', '21:00'],
    timezone TEXT DEFAULT 'Asia/Dhaka',
    gap_hours INTEGER DEFAULT 4,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. Facebook Scheduled Queue Posts
CREATE TABLE IF NOT EXISTS public.queue_posts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    page_id UUID NOT NULL REFERENCES public.fb_pages(id) ON DELETE CASCADE,
    post_type TEXT DEFAULT 'reel' CHECK (post_type IN ('reel', 'video', 'photo', 'text')),
    media_url TEXT,
    thumbnail_url TEXT,
    title TEXT,
    caption TEXT,
    scheduled_at TIMESTAMPTZ NOT NULL,
    status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'published', 'failed')),
    published_post_id TEXT,
    error_message TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 6. YouTube Connected Channels
CREATE TABLE IF NOT EXISTS public.yt_channels (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    channel_id TEXT NOT NULL,
    title TEXT NOT NULL,
    thumbnail_url TEXT,
    access_token TEXT NOT NULL,
    refresh_token TEXT NOT NULL,
    token_expiry TIMESTAMPTZ,
    daily_quota_used INTEGER DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 7. YouTube Scheduled Posts
CREATE TABLE IF NOT EXISTS public.yt_posts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    channel_id UUID NOT NULL REFERENCES public.yt_channels(id) ON DELETE CASCADE,
    media_url TEXT NOT NULL,
    title TEXT NOT NULL,
    description TEXT,
    tags TEXT[] DEFAULT '{}',
    visibility TEXT DEFAULT 'public' CHECK (visibility IN ('public', 'unlisted', 'private')),
    made_for_kids BOOLEAN DEFAULT FALSE,
    scheduled_at TIMESTAMPTZ NOT NULL,
    status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'published', 'failed')),
    published_video_id TEXT,
    error_message TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 8. Media Folders
CREATE TABLE IF NOT EXISTS public.media_folders (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 9. Media Files
CREATE TABLE IF NOT EXISTS public.media_files (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    folder_id UUID REFERENCES public.media_folders(id) ON DELETE SET NULL,
    name TEXT NOT NULL,
    storage_path TEXT NOT NULL,
    url TEXT NOT NULL,
    size BIGINT DEFAULT 0,
    mime_type TEXT,
    duration NUMERIC,
    is_auto_delete BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 10. Auto Download & Upload (ADU) Sources
CREATE TABLE IF NOT EXISTS public.adu_sources (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    target_page_id UUID NOT NULL REFERENCES public.fb_pages(id) ON DELETE CASCADE,
    source_platform TEXT NOT NULL CHECK (source_platform IN ('tiktok', 'youtube', 'instagram', 'facebook')),
    source_identifier TEXT NOT NULL,
    watermark_enabled BOOLEAN DEFAULT TRUE,
    watermark_text TEXT,
    watermark_logo_url TEXT,
    status TEXT DEFAULT 'active' CHECK (status IN ('active', 'paused')),
    last_checked_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 11. Copyright Checks
CREATE TABLE IF NOT EXISTS public.copyright_checks (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    media_url TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'clean' CHECK (status IN ('clean', 'potential_match', 'copyrighted')),
    details JSONB DEFAULT '{}',
    checked_at TIMESTAMPTZ DEFAULT NOW()
);

-- 12. Token Ledger
CREATE TABLE IF NOT EXISTS public.token_ledger (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    amount INTEGER NOT NULL,
    action TEXT NOT NULL,
    description TEXT,
    balance_after INTEGER NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 13. User Custom API Keys (BYOK)
CREATE TABLE IF NOT EXISTS public.user_api_keys (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE UNIQUE,
    elevenlabs_api_key TEXT,
    youtube_api_key TEXT,
    google_client_id TEXT,
    google_client_secret TEXT,
    copyright_api_key TEXT,
    fb_app_id TEXT,
    fb_app_secret TEXT,
    gemini_keys JSONB DEFAULT '[]'::jsonb,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 14. Trigger on New User Signup -> Automatically Create Profile & Credit 20 Bonus Tokens
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO public.profiles (id, email, display_name, token_balance)
    VALUES (
        NEW.id,
        NEW.email,
        COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name', split_part(NEW.email, '@', 1)),
        20
    );

    INSERT INTO public.token_ledger (user_id, amount, action, description, balance_after)
    VALUES (
        NEW.id,
        20,
        'welcome_bonus',
        'Welcome bonus on signup',
        20
    );

    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 14. Platform Settings (Global Configuration)
CREATE TABLE IF NOT EXISTS public.platform_settings (
    id TEXT PRIMARY KEY DEFAULT 'default',
    brand_name TEXT DEFAULT 'AR Automation',
    support_whatsapp TEXT DEFAULT '8801700000000',
    support_whatsapp_display TEXT DEFAULT '+880 1700-000000',
    support_facebook_url TEXT DEFAULT 'https://facebook.com',
    support_email TEXT DEFAULT 'support@arautomation.live',
    announcement TEXT,
    maintenance_mode BOOLEAN DEFAULT FALSE,
    plans JSONB DEFAULT '{"basic":{"name":"Basic","price":5,"tokens":800,"pricePerVideo":"$0.0063"},"pro":{"name":"Pro","price":10,"tokens":1700,"pricePerVideo":"$0.0059","popular":true},"ultra":{"name":"Ultra Pro","price":20,"tokens":4000,"pricePerVideo":"$0.0050"}}'::jsonb,
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

INSERT INTO public.platform_settings (id) VALUES ('default') ON CONFLICT (id) DO NOTHING;

-- 15. Admin Audit Logs
CREATE TABLE IF NOT EXISTS public.admin_audit_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    admin_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    admin_name TEXT DEFAULT 'Admin',
    action TEXT NOT NULL,
    target_user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    target_user_email TEXT,
    amount INTEGER,
    details TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Security-definer helper to avoid RLS recursion when checking admin role on profiles
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'admin'
  );
$$ LANGUAGE sql SECURITY DEFINER SET search_path = public;

-- Drop trigger if exists and recreate
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Enable Row Level Security (RLS) on all tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fb_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fb_pages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.page_schedules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.queue_posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.yt_channels ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.yt_posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.media_folders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.media_files ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.adu_sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.copyright_checks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.token_ledger ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_api_keys ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_audit_logs ENABLE ROW LEVEL SECURITY;

-- Standard RLS Policies: Users can only see & modify their own data
DROP POLICY IF EXISTS "Users can view own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
DROP POLICY IF EXISTS "Admins can view all profiles" ON public.profiles;
DROP POLICY IF EXISTS "Admins can update all profiles" ON public.profiles;
DROP POLICY IF EXISTS "Anyone can view platform settings" ON public.platform_settings;
DROP POLICY IF EXISTS "Admins can update platform settings" ON public.platform_settings;
DROP POLICY IF EXISTS "Admins can view audit logs" ON public.admin_audit_logs;

CREATE POLICY "Users can view own profile" ON public.profiles FOR SELECT USING (auth.uid() = id);
CREATE POLICY "Users can update own profile" ON public.profiles FOR UPDATE USING (auth.uid() = id);

-- Admins can view and update all profiles
CREATE POLICY "Admins can view all profiles" ON public.profiles FOR SELECT USING (public.is_admin());
CREATE POLICY "Admins can update all profiles" ON public.profiles FOR UPDATE USING (public.is_admin());

CREATE POLICY "Anyone can view platform settings" ON public.platform_settings FOR SELECT USING (true);
CREATE POLICY "Admins can update platform settings" ON public.platform_settings FOR ALL USING (public.is_admin());

CREATE POLICY "Admins can view audit logs" ON public.admin_audit_logs FOR ALL USING (public.is_admin());

CREATE POLICY "Users can access own fb_accounts" ON public.fb_accounts FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Users can access own fb_pages" ON public.fb_pages FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Users can access own page_schedules" ON public.page_schedules FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Users can access own queue_posts" ON public.queue_posts FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Users can access own yt_channels" ON public.yt_channels FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Users can access own yt_posts" ON public.yt_posts FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Users can access own media_folders" ON public.media_folders FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Users can access own media_files" ON public.media_files FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Users can access own adu_sources" ON public.adu_sources FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Users can access own copyright_checks" ON public.copyright_checks FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Users can access own token_ledger" ON public.token_ledger FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Users can access own user_api_keys" ON public.user_api_keys FOR ALL USING (auth.uid() = user_id);
