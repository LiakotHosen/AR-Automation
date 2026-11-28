# AR Automation — Multi-Platform Scheduling, AI Clipper & In-Browser Video Studio

> **AR Automation** is a full-stack SaaS platform built with **Next.js 16 (App Router + Turbopack)**, **React 19**, **TypeScript**, **Tailwind CSS v4**, and **Supabase PostgreSQL**. It combines Facebook Reels & video scheduling, YouTube BYOK scheduling, Gemini-powered AI Clipper with Hormozi captions & live VoiceFX, a 4-pane NLE AI Video Editor, and an integrated Admin Control Center.

---

## 🚀 Key Highlights & Architecture

- **100% Native Clean Codebase**: Written in modular TypeScript with zero legacy obfuscated bundles.
- **4-Pane NLE AI Video Editor (`/app/video-editor`)**: HTML5 Canvas compositor (`16:9`, `9:16` Reels, `1:1`, `4:5`, `Original`), multi-track timeline (`EditorTimeline`), properties inspector (`EditorInspector`), Ken Burns motion presets, CSS/Canvas filters, transitions, text overlays, stickers, voiceover/TTS, and IndexedDB project persistence (`ar_video_editor_db`).
- **AI Clipper & VoiceFX (`/app/ai-clipper`)**: Viral story detection via Google Gemini (`gemini-2.5-flash` / `gemini-2.0-flash`) with multi-key rotation, YouTube `captionTracks` / frame-sampling analysis, manual range clipping, Hormozi-style yellow captions, 9:16 Blur BG, and Web Audio VoiceFX presets.
- **BYOK (Bring Your Own Key) Model**: Users supply their own Google Gemini, YouTube/Google OAuth, Meta Graph API, and ElevenLabs keys.
- **Role-Based Governance**: `admin` and `individual` roles enforced by `src/middleware.ts` and server-side `requireAdminUser()` guards, backed by Supabase Row Level Security (RLS).

---

## 📂 Route Directory & Feature Matrix

### 🌐 Public & Authentication Routes
| Route | Description |
|---|---|
| `/` | Landing page featuring Hero, interactive Token/Plan Calculator, dynamic Pricing Tiers, and FAQ. |
| `/login` | User sign-in with email & password. |
| `/signup` | User registration with automated **+20 Free Welcome Token** allotment via Supabase trigger. |
| `/reset-password` | Password reset flow. |
| `/auth/callback` | Supabase OAuth / email confirmation callback handler. |
| `/privacy` | Official Privacy Policy and data retention terms. |

### 🛠️ App Workspace (`/app/*`)
| Route | Description |
|---|---|
| `/app` | Main dashboard displaying operational metrics, 10 GB storage tracker, quick studio shortcuts, and recent posts. |
| `/app/pages` | Facebook Page Manager with Meta Graph API token validation and page discovery. |
| `/app/queue` | Facebook Post Scheduler supporting Reels, Videos, Photos, and Text with timezone and gap controls. |
| `/app/youtube` | YouTube Video Scheduler with Google OAuth BYOK, tag generation, and quota management. |
| `/app/media` | Media Library with folder hierarchies, uploads, and watermark branding. |
| `/app/video-editor` | 4-pane NLE AI Video Editor with multi-track timeline, inspector, transitions, filters, TTS/voiceover, and browser export. |
| `/app/ai-clipper` | Gemini-powered viral clip detector, manual timestamp clipper, Hormozi captions, and live VoiceFX studio. |
| `/app/adu` | Auto Download & Upload (ADU) pipeline configuration for creator channels. |
| `/app/copyright-check` | Audio/video rights pre-check utility before publishing. |
| `/app/downloader` | Video downloader utility for TikTok, Facebook, and YouTube links. |
| `/app/insights` | Page performance analytics and engagement overview. |
| `/app/ads` | Meta Ads and boosted campaign manager. |
| `/app/bulk-delete` | Bulk cleanup utility for scheduled or published posts. |
| `/app/wallet` | Token balance monitor, transaction history ledger, and top-up plans. |
| `/app/settings` | BYOK API Key credentials manager (Google OAuth, Meta Graph API, ElevenLabs, Gemini). |
| `/app/profile` | User display name, timezone, avatar, and password settings. |

### 👑 Admin Control Center (`/app/admin/*`)
| Route | Description |
|---|---|
| `/app/admin` | Global administrative overview (users, tokens in circulation, active pages, audit trail). |
| `/app/admin/users` | User management table with live search, token credit/debit modal, status toggle, and role switching (`individual` ↔ `admin`). |
| `/app/admin/pricing` | Dynamic pricing tier manager (`basic`, `pro`, `ultra`). |
| `/app/admin/settings` | Global platform settings: brand name, support WhatsApp, Facebook URL, support email, maintenance mode, and announcement banner. |

---

## 🗄️ Database Architecture (`./supabase_schema.sql`)

All 15 PostgreSQL tables and Row Level Security (RLS) policies are defined in `./supabase_schema.sql` inside this project root:
`profiles`, `fb_accounts`, `fb_pages`, `page_schedules`, `queue_posts`, `yt_channels`, `yt_posts`, `media_folders`, `media_files`, `adu_sources`, `copyright_checks`, `token_ledger`, `user_api_keys`, `platform_settings`, and `admin_audit_logs`.

---

## ⚙️ Portable Setup & Installation (After Unzipping / Moving)

Everything required to run and deploy **AR Automation** is self-contained inside this folder (`ai-automation/`).

### 1. Install Dependencies
```bash
cd ai-automation
npm install
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env.local` and fill in your Supabase credentials:
```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-supabase-service-role-key
```
*(If Supabase env vars are omitted, the app falls back to local browser demo mode.)*

### 3. Apply PostgreSQL Schema
Run `./supabase_schema.sql` in your Supabase SQL Editor.

### 4. Run Development Server
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000).

### 5. Production Build
```bash
npm run build
npm start
```
See [PROJECT_REPORT.md](./PROJECT_REPORT.md) for the complete technical architecture, API specification, and verification report.
