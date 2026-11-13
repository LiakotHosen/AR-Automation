# AI Automation — Enterprise Multi-Platform Scheduling & In-Browser Video Studio

> **AI Automation** is an industry-standard, fully custom full-stack SaaS platform built with **Next.js 15 App Router**, **TypeScript**, **Tailwind CSS v4**, and **Supabase PostgreSQL**. It empowers social media creators, marketing agencies, and publishers to automate Facebook Reels & video publishing, schedule YouTube videos with BYOK (Bring Your Own Keys) quota tracking, edit videos directly in the browser via an HTML5 Canvas engine, and manage everything through an integrated Admin Panel.

---

## 🚀 Key Highlights & Architecture

- **100% Native Clean Codebase**: No legacy binary blobs or obfuscated JS. Written completely in idiomatic, modular TypeScript with zero vendor lock-in.
- **Client-Side Heavy Video Engine**: In-browser Canvas compositor and `MediaRecorder` 1080p exporter — eliminates high server GPU compute expenses.
- **BYOK (Bring Your Own Key) Model**: Users provide their own YouTube Data API v3 and Google Cloud Project credentials (10,000 free daily units) and ElevenLabs keys, allowing the platform to run at near-zero infrastructure cost.
- **Zero Legacy Residuals**: All legacy contact numbers, personal profile links, and hardcoded branding have been completely scrubbed and replaced with an interactive **Admin Control Center**.
- **Role-Based Governance**: Native `admin` and `individual` roles with a dedicated `/app/admin` suite.

---

## 📂 Route Directory & Feature Matrix

### 🌐 Public & Authentication Routes
| Route | Description |
|---|---|
| `/` | Landing page featuring Hero, interactive Token/Plan Calculator, dynamic Pricing Tiers, and FAQ. |
| `/login` | Secure user sign-in with email & password or OAuth. |
| `/signup` | User registration with automated **+20 Free Welcome Token** allotment. |
| `/reset-password` | Password reset with email verification flow. |
| `/privacy` | Official Privacy Policy and data retention terms. |

### 🛠️ App Workspace (`/app/*`)
| Route | Description |
|---|---|
| `/app` | Main dashboard displaying 8 operational metrics, 10 GB storage tracker, ADU status, and recent posts. |
| `/app/pages` | Facebook Page Manager with Meta Graph API token (`EAAG...`) validation and page discovery. |
| `/app/queue` | Post Scheduler supporting Reels, Videos, Photos, and Text with timezone and gap controls. |
| `/app/youtube` | YouTube Video Scheduler with Google OAuth BYOK, tag generation, and quota management. |
| `/app/media` | Media Library with folder hierarchies, drag-and-drop uploads, and dynamic watermark branding. |
| `/app/video-editor` | In-browser HTML5 Canvas Video Studio (`16:9`, `9:16` Reels, `1:1`, `4:5`), Ken Burns camera motion, Face Blur/Mosaic, multi-track audio recorder, and ElevenLabs/OpenAI TTS. |
| `/app/adu` | Auto Download & Upload (ADU) pipeline: monitor creator channels (TikTok/YouTube/IG) and auto-publish. |
| `/app/copyright-check` | Meta Rights Manager audio/video fingerprint pre-scanner before publishing. |
| `/app/downloader` | Watermark-free downloader for TikTok, Facebook Reels, YouTube, and Instagram. |
| `/app/insights` | Graph API page performance analytics and engagement graphs. |
| `/app/ads` | Meta Ads and boosted campaign launcher. |
| `/app/bulk-delete` | Bulk cleanup utility for past scheduled or published posts. |
| `/app/wallet` | Token balance monitor, transaction history ledger, and top-up simulator. |
| `/app/settings` | BYOK API Key credentials manager (Google OAuth, Meta Graph API, ElevenLabs). |
| `/app/profile` | User display name, avatar, and password settings. |

### 👑 Admin Control Center (`/app/admin/*`)
| Route | Description |
|---|---|
| `/app/admin` | Global administrative overview (total users, tokens in circulation, revenue, active pages, audit trail). |
| `/app/admin/users` | User management table with live search, token credit/debit modal, and role switching (`user` ↔ `admin`). |
| `/app/admin/pricing` | Dynamic pricing tier manager (starter/pro/agency tokens, prices, and welcome bonuses). |
| `/app/admin/settings` | Platform settings: global support WhatsApp number, Facebook URL, support email, maintenance mode, and announcement banner. |

---

## 🗄️ Database Architecture (`supabase_schema.sql`)

The database is built on PostgreSQL with Supabase Row Level Security (RLS) enabled across all tables:

1. `profiles`: User accounts, token balance, 10 GB storage quota, and role (`individual` or `admin`).
2. `fb_accounts`: Connected Meta Graph API tokens and user permissions.
3. `fb_pages`: Discovered Facebook Pages with follower counts and page access tokens.
4. `page_schedules`: Automated posting time slots and timezone definitions per page.
5. `queue_posts`: Scheduled queue posts with publication states (`pending`, `processing`, `published`, `failed`).
6. `yt_channels`: Connected YouTube channels with Google OAuth refresh tokens.
7. `yt_posts`: Scheduled YouTube video uploads and metadata.
8. `media_folders`: Organizational folder structures for assets.
9. `media_files`: Uploaded video, audio, and image assets with storage usage accounting.
10. `adu_sources`: Monitored creator accounts for automated mirroring pipelines.
11. `copyright_checks`: Video/audio fingerprint scan logs.
12. `token_ledger`: Immutable audit ledger tracking every token debit and credit transaction.
13. `user_api_keys`: Encrypted BYOK third-party credentials.
14. `platform_settings`: Global platform configuration (WhatsApp support, Facebook URL, banners).
15. `admin_audit_logs`: Detailed administrative action audit trail.

---

## ⚙️ Setup & Installation

### 1. Clone & Install Dependencies
```bash
cd e:\Jam\ai-automation
npm install
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env.local` and add your Supabase credentials:
```env
NEXT_PUBLIC_SUPABASE_URL=https://your-supabase-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-supabase-service-role-key
```

### 3. Apply PostgreSQL Schema
Execute `e:\Jam\supabase_schema.sql` directly in your Supabase SQL Editor.

### 4. Run Development Server
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) (or `http://localhost:3001` if port 3000 is occupied).

### 5. Production Build
```bash
npm run build
npm start
```
Verified with Turbopack: 31 static and dynamic routes compile cleanly with zero errors.

---

## 🛡️ License & Branding
- **Brand**: AI Automation
- **Code Quality**: Enterprise-grade clean Next.js 15 & TypeScript architecture.
