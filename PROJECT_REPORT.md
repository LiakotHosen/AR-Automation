# AR Automation — Full Project Technical Report

**Generated:** 2026-11-28  
**Project Folder:** `ai-automation/` (Self-Contained & Ready to Archive/Deploy)  
**Brand Name:** AR Automation  
**Primary Framework:** Next.js `16.4.6` (App Router, Turbopack, Cache Components) + React `19.3.0` + TypeScript `^5` + Tailwind CSS `4.3.3` + Supabase (`@supabase/ssr` `^0.12.7`, `@supabase/supabase-js` `^2.119.0`)

---

## 1. Executive Summary & Portability Status

**AR Automation** is a full-stack social media automation, AI clipping, and browser-based video editing SaaS application. All deployable source code, configuration templates, database schema, and documentation have been consolidated inside the `ai-automation/` folder so the directory can be zipped and moved to any target environment without external file dependencies.

### Self-Contained Root Contents (`ai-automation/`)
- `src/` — All Next.js App Router pages, API route handlers, UI components, middleware, and client/server libraries.
- `public/` — Static public SVG assets (`file.svg`, `globe.svg`, `next.svg`, `vercel.svg`, `window.svg`).
- `supabase_schema.sql` — Master PostgreSQL schema (15 tables, triggers, helper functions, and RLS policies), moved inside the project root for single-folder portability.
- `.env.example` — Environment variable template (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`).
- `package.json` & `package-lock.json` — Exact dependency manifest and lockfile.
- `next.config.ts`, `tsconfig.json`, `eslint.config.mjs`, `.gitignore`, `AGENTS.md`, `README.md`, `PROJECT_REPORT.md`.

> **Tip for Zipping:** You may exclude `node_modules/` and `.next/` when creating a `.zip` archive to keep the archive lightweight, then run `npm install` and `npm run build` in the destination directory.

---

## 2. Technology Stack & Dependencies

### Runtime Dependencies (`package.json`)
| Package | Version | Purpose |
|---|---|---|
| `next` | `16.4.6` | App Router, API Routes, Turbopack build & server runtime |
| `react` / `react-dom` | `19.3.0` | UI rendering & client state |
| `@supabase/supabase-js` | `^2.119.0` | Supabase Auth, PostgreSQL queries, Admin service client |
| `@supabase/ssr` | `^0.12.7` | Cookie-based SSR session management in middleware & API routes |
| `lucide-react` | `^1.72.0` | Icon system across dashboard, studio, and editor panes |
| `clsx` | `^2.1.1` | Conditional CSS class composition |
| `tailwind-merge` | `^3.7.0` | Tailwind utility deduplication |

### Dev Dependencies
- `typescript` (`^5`), `@types/node` (`^20`), `@types/react` (`^19`), `@types/react-dom` (`^19`)
- `tailwindcss` (`4.3.3`), `@tailwindcss/turbopack` (`4.3.3`)
- `eslint` (`^9`), `eslint-config-next` (`16.4.6`)

### Next.js Configuration (`next.config.ts`)
- `cacheComponents: true`
- `partialPrefetching: true`
- `turbopack.rules["*.css"]` configured with `@tailwindcss/turbopack`

---

## 3. Application Route Architecture (43 Build Targets)

### 3.1 Public & Auth Routes (6 Routes)
| Route | File | Functionality |
|---|---|---|
| `/` | `src/app/page.tsx` | Marketing landing page, interactive token/plan cost calculator, dynamic pricing tiers, FAQ |
| `/login` | `src/app/login/page.tsx` | Email/password sign-in (Supabase Auth or local demo mode fallback) |
| `/signup` | `src/app/signup/page.tsx` | Account registration with +20 welcome tokens |
| `/reset-password` | `src/app/reset-password/page.tsx` | Password reset request & update flow |
| `/auth/callback` | `src/app/auth/callback/route.ts` | Auth code exchange callback for Supabase sessions |
| `/privacy` | `src/app/privacy/page.tsx` | Privacy policy for AR Automation (`support@arautomation.live`) |

### 3.2 User Dashboard Workspace (`/app/*` — 17 Routes)
Protected by `src/middleware.ts` when Supabase credentials are configured (redirects unauthenticated users to `/login`).

| Route | File | Functionality |
|---|---|---|
| `/app` | `src/app/app/page.tsx` | Overview dashboard: operational metrics, storage meter (10 GB quota), AI Studio quick links, recent queue activity |
| `/app/ai-clipper` | `src/app/app/ai-clipper/page.tsx` | **AI Clipper**: Gemini multi-key rotation, YouTube URL & local video analysis, manual start/end clipping, Hormozi yellow captions, 9:16 blurred background mode, live Web Audio VoiceFX, Canvas/MediaRecorder export |
| `/app/video-editor` | `src/app/app/video-editor/page.tsx` | **4-Pane NLE AI Video Editor**: Left tool rail (`auto`, `media`, `audio`, `text`, `voiceover`, `transitions`, `effects`, `stickers`), asset browser, HTML5 Canvas viewport (`original`, `9:16`, `16:9`, `1:1`, `4:5`), right `EditorInspector`, bottom `EditorTimeline`, IndexedDB auto-save |
| `/app/pages` | `src/app/app/pages/page.tsx` | Facebook Page connection & token management |
| `/app/queue` | `src/app/app/queue/page.tsx` | Facebook Reels, Video, Photo, and Text post scheduler |
| `/app/youtube` | `src/app/app/youtube/page.tsx` | YouTube channel connection & scheduled upload manager |
| `/app/media` | `src/app/app/media/page.tsx` | Folder-based media asset library & upload storage tracker |
| `/app/adu` | `src/app/app/adu/page.tsx` | Auto Download & Upload (ADU) source monitoring & watermark rules |
| `/app/insights` | `src/app/app/insights/page.tsx` | Page reach, engagement, and performance insights |
| `/app/copyright-check` | `src/app/app/copyright-check/page.tsx` | Pre-publish copyright & rights check interface |
| `/app/downloader` | `src/app/app/downloader/page.tsx` | Multi-platform video link downloader UI |
| `/app/ads` | `src/app/app/ads/page.tsx` | Boost & Meta Ads campaign management UI |
| `/app/bulk-delete` | `src/app/app/bulk-delete/page.tsx` | Bulk post deletion utility |
| `/app/wallet` | `src/app/app/wallet/page.tsx` | Token balance, ledger history, and plan top-up options |
| `/app/settings` | `src/app/app/settings/page.tsx` | BYOK credentials manager (Gemini keys, Google OAuth, Meta App ID/Secret, ElevenLabs, Copyright API) |
| `/app/profile` | `src/app/app/profile/page.tsx` | Display name, timezone, avatar, and account profile settings |

### 3.3 Admin Control Center (`/app/admin/*` — 4 Routes)
Guarded by `src/middleware.ts` (`role === "admin"`) and server-side `requireAdminUser()` in `src/lib/supabaseServer.ts`.

| Route | File | Functionality |
|---|---|---|
| `/app/admin` | `src/app/app/admin/page.tsx` | System KPIs, user count, token circulation, connected pages, recent admin audit logs |
| `/app/admin/users` | `src/app/app/admin/users/page.tsx` | User directory, search, credit/debit tokens, suspend/activate accounts, promote/demote `admin` role |
| `/app/admin/pricing` | `src/app/app/admin/pricing/page.tsx` | Live pricing & token allotment editor (`basic`, `pro`, `ultra`) |
| `/app/admin/settings` | `src/app/app/admin/settings/page.tsx` | Global brand name, support WhatsApp/email/Facebook URL, announcement banner, maintenance mode |

---

## 4. Backend API Endpoints (`src/app/api/*` — 14 Routes)

| Endpoint | Method(s) | Auth / Guard | Behavior & External Integration |
|---|---|---|---|
| `/api/auth/me` | `GET`, `PATCH` | Supabase SSR session | Fetches/updates current user `profiles` row and last 50 `token_ledger` entries (falls back to `{ configured: false }` if Supabase env vars are unset) |
| `/api/public/config` | `GET` | Public (`await connection()`) | Reads `platform_settings` (`id = 'default'`) for landing/auth/support configuration, with `DEFAULT_PLATFORM_CONFIG` fallback |
| `/api/admin/overview` | `GET` | `requireAdminUser()` | Returns all `profiles`, `fb_pages` counts per user, and last 50 `admin_audit_logs` |
| `/api/admin/users/role` | `POST` | `requireAdminUser()` | Updates user `role` (`individual` / `admin`) or `status` (`active` / `suspended`), prevents self-demotion/self-suspension, writes audit log |
| `/api/admin/tokens` | `POST` | `requireAdminUser()` | Credits or debits user `token_balance`, appends entries to both `token_ledger` and `admin_audit_logs` |
| `/api/admin/pricing` | `PUT` | `requireAdminUser()` | Normalizes and saves `basic`, `pro`, `ultra` plans to `platform_settings`, computes `pricePerVideo`, writes audit log |
| `/api/admin/settings` | `PUT` | `requireAdminUser()` | Updates global brand, support links, announcement, and `maintenance_mode` in `platform_settings`, writes audit log |
| `/api/ai-clipper/validate-key` | `POST` | Open (BYOK keys in body) | Tests up to 20 Google Gemini API keys against `generativelanguage.googleapis.com/v1beta/models` and classifies `ok`, `limit`, or `bad` |
| `/api/ai-clipper/analyze` | `POST` | Open (BYOK keys in body) | Fetches YouTube oEmbed + duration + public `captionTracks` (or accepts sampled base64 JPEG frames), rotates through user Gemini keys (`gemini-2.5-flash` → `gemini-2.0-flash`), returns structured viral clip windows & captions |
| `/api/ai-clipper/fetch-video` | `POST` | Open | Resolves direct `.mp4/.webm/.mov/.m3u8` URLs or YouTube oEmbed metadata (notes local upload/Media Library requirement for social links in browser render mode) |
| `/api/facebook/post` | `POST` | Page token in body | Posts `reel`/`video` (`/{pageId}/videos`) or `photo`/`text` (`/{pageId}/feed`) via Meta Graph API `v19.0` |
| `/api/voice/tts` | `POST` | Optional ElevenLabs key | Calls ElevenLabs `eleven_multilingual_v2` TTS API when `provider === "elevenlabs"` and `apiKey` is provided; otherwise returns sample speech audio URL |
| `/api/youtube/upload` | `POST` | Access token in body | Validates YouTube upload metadata and currently returns a simulated scheduled `videoId` response (ready to wire to Google resumable upload session) |
| `/api/download/video` | `POST` | URL in body | Identifies platform (`Facebook`, `TikTok`, `YouTube`) and currently returns a sample stream payload (ready to wire to a server-side `yt-dlp` / media proxy worker if needed) |

---

## 5. Core Client Engines & Libraries (`src/lib/*` & `src/components/*`)

| File | Responsibility |
|---|---|
| `src/lib/editorTypes.ts` | Data models & helpers for `EditorProjectState`, `EditorClip`, `EditorAudioTrack`, `EditorTextLayer`, `EditorStickerLayer`, aspect presets (`9:16`, `16:9`, `1:1`, `4:5`, `original`), motion presets, CSS/Canvas filters, transitions, `clipDuration()`, `audioDuration()`, `createEditorId()`, and `formatTimecodeMs()` |
| `src/lib/editorDb.ts` | IndexedDB persistence (`ar_video_editor_db`) for saving/loading/clearing NLE editor projects locally in the browser |
| `src/components/editor/EditorTimeline.tsx` | Interactive multi-track NLE timeline with playhead scrubbing, clip/audio/text/sticker drag & trim handles, zoom, snap-to-grid, loop toggle, split, duplicate, and nudge controls |
| `src/components/editor/EditorInspector.tsx` | Context-sensitive property inspector for canvas aspect/background/watermark, clip trim/speed/volume/fade/filter/motion/transition/face-blur, audio tracks, text styling/animation, and stickers |
| `src/lib/clipperDb.ts` | IndexedDB store (`jam_clipper_db`) for saving AI Clipper source videos/clips locally |
| `src/lib/clipperHelpers.ts` | Frame sampling, SRT/caption helpers, and clip formatting utilities for AI Clipper |
| `src/lib/voicefx.ts` | Web Audio API DSP graph for live VoiceFX transformations (pitch, formant/filter, distortion/echo presets) |
| `src/lib/config.ts` | `PlatformConfig` defaults (`AR Automation`, pricing tiers, support links) and `localStorage` cache migration |
| `src/lib/store.ts` | Client state management, local demo mode store, token deduction, and Media Library state |
| `src/lib/adminStore.ts` | Admin panel state & API client helpers (supports both live Supabase APIs and demo fallback) |
| `src/lib/supabase.ts` | Browser Supabase client singleton & `isSupabaseConfigured()` check |
| `src/lib/supabaseServer.ts` | Server-side SSR Supabase client, Service Role Admin client, and `requireAdminUser()` helper |
| `src/components/layout/Sidebar.tsx`, `Topbar.tsx`, `DashboardLayout.tsx` | Responsive shell navigation, dynamic brand/announcement rendering, user balance/profile header |
| `src/components/ai/GeminiKeysPanel.tsx`, `TimelineRangeScrubber.tsx` | Reusable multi-key Gemini validator panel and manual clip range scrubber |

---

## 6. Database Schema (`./supabase_schema.sql`)

Executed directly in Supabase PostgreSQL SQL Editor:
- **15 Tables**: `profiles`, `fb_accounts`, `fb_pages`, `page_schedules`, `queue_posts`, `yt_channels`, `yt_posts`, `media_folders`, `media_files`, `adu_sources`, `copyright_checks`, `token_ledger`, `user_api_keys`, `platform_settings`, `admin_audit_logs`.
- **Automated Signup Trigger**: `public.handle_new_user()` on `auth.users` creates the `profiles` row with `token_balance = 20` and inserts a `welcome_bonus` entry into `token_ledger`.
- **RLS & Admin Security**: Row Level Security is enabled on all 15 tables. User tables enforce `auth.uid() = user_id`; admin tables and cross-user management use `public.is_admin()` (`SECURITY DEFINER`) to prevent RLS recursion.

---

## 7. Environment Variables & Setup Checklist (New Directory / Server)

1. **Extract** the `ai-automation/` folder into your target directory.
2. **Install dependencies**:
   ```bash
   cd ai-automation
   npm install
   ```
3. **Create `.env.local`** from `.env.example`:
   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
   SUPABASE_SERVICE_ROLE_KEY=your-supabase-service-role-key
   ```
4. **Provision Database**: Run `supabase_schema.sql` in the Supabase SQL Editor.
5. **Promote First Admin User**: Sign up an account in the app, then in Supabase SQL Editor run:
   ```sql
   UPDATE public.profiles SET role = 'admin' WHERE email = 'your-admin@example.com';
   ```
6. **Start App**:
   - Development: `npm run dev`
   - Production: `npm run build && npm start`

---

## 8. Verification Results

Verified after final file consolidation and edits:
- **ESLint**: `0` errors across modified and core source files (`npm run lint` / targeted `eslint`).
- **TypeScript (`npx tsc --noEmit`)**: Passed cleanly with exit code `0`.
- **Next.js Production Build (`npm run build`)**: Passed cleanly (`43/43` static/dynamic routes generated with Turbopack).
- **Note**: Next.js `16.4.6` logs a deprecation notice that `src/middleware.ts` can optionally be migrated to `proxy` in future Next.js versions; current routing and auth guards execute normally.
