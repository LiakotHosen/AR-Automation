"use client";

import { useEffect, useState } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { GeminiKeysPanel } from "@/components/ai/GeminiKeysPanel";
import { getAppState, saveAppState } from "@/lib/store";
import {
  KeyRound,
  ShieldCheck,
  Mic,
  Copy,
  CheckCircle2,
} from "lucide-react";
import { YoutubeIcon, FacebookIcon } from "@/components/icons/SocialIcons";

export default function SettingsPage() {
  const [copyrightKey, setCopyrightKey] = useState("");
  const [ytApiKey, setYtApiKey] = useState("");
  const [googleClientId, setGoogleClientId] = useState("");
  const [googleClientSecret, setGoogleClientSecret] = useState("");
  const [fbAppId, setFbAppId] = useState("");
  const [fbAppSecret, setFbAppSecret] = useState("");
  const [elevenLabsKey, setElevenLabsKey] = useState("");
  const [origin, setOrigin] = useState("https://arautomation.live");
  const [savedMessage, setSavedMessage] = useState<string | null>(null);

  useEffect(() => {
    const t = window.setTimeout(() => {
      setOrigin(window.location.origin);
      const s = getAppState();
      setCopyrightKey(s.apiKeys.copyright_api_key || "");
      setYtApiKey(s.apiKeys.youtube_api_key || "");
      setGoogleClientId(s.apiKeys.google_client_id || "");
      setGoogleClientSecret(s.apiKeys.google_client_secret || "");
      setFbAppId(s.apiKeys.fb_app_id || "");
      setFbAppSecret(s.apiKeys.fb_app_secret || "");
      setElevenLabsKey(s.apiKeys.elevenlabs_api_key || "");
    }, 0);
    return () => window.clearTimeout(t);
  }, []);

  const handleSaveKeys = (e: React.FormEvent) => {
    e.preventDefault();
    const currentState = getAppState();
    currentState.apiKeys = {
      ...currentState.apiKeys,
      copyright_api_key: copyrightKey.trim(),
      youtube_api_key: ytApiKey.trim(),
      google_client_id: googleClientId.trim(),
      google_client_secret: googleClientSecret.trim(),
      fb_app_id: fbAppId.trim(),
      fb_app_secret: fbAppSecret.trim(),
      elevenlabs_api_key: elevenLabsKey.trim(),
    };
    saveAppState(currentState);
    setSavedMessage("All API keys and credentials saved!");
    setTimeout(() => setSavedMessage(null), 3000);
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setSavedMessage("Copied to clipboard: " + text);
    setTimeout(() => setSavedMessage(null), 2500);
  };

  return (
    <DashboardLayout>
      <div className="space-y-8 max-w-4xl">
        {/* Header */}
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            Settings & API Keys
          </h1>
          <p className="text-xs text-neutral-400 mt-1">
            Add your own free keys once — every tool uses them automatically.
          </p>
        </div>

        {savedMessage && (
          <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
            <span>{savedMessage}</span>
          </div>
        )}

        <form onSubmit={handleSaveKeys} className="space-y-6">
          {/* 0. Google Gemini API Keys (Shared across AI Clipper & AI Tools) */}
          <div className="p-6 rounded-2xl bg-[#150f14] border border-white/5 space-y-2">
            <GeminiKeysPanel
              defaultOpen={true}
              onNotify={(_type, text) => {
                setSavedMessage(text);
                setTimeout(() => setSavedMessage(null), 3000);
              }}
            />
          </div>

          {/* 1. Copyright Check Key */}
          <div className="p-6 rounded-2xl bg-[#150f14] border border-white/5 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-rose-500/10 text-rose-400 flex items-center justify-center">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-white">Copyright Check — API Key</h2>
                <p className="text-xs text-neutral-400">Used for: Facebook Rights Manager search</p>
              </div>
            </div>

            <div className="text-[11px] text-neutral-400 space-y-1.5 pl-1">
              <p>1. Sign up free with your Google account (500 free searches every month).</p>
              <p>2. Copy your API key (starts with <code className="text-white font-mono">fc-</code>).</p>
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                value={copyrightKey}
                onChange={(e) => setCopyrightKey(e.target.value)}
                placeholder="fc-••••••••••••••••"
                className="flex-1 p-2.5 rounded-xl bg-black/40 border border-white/10 text-xs font-mono text-white placeholder-neutral-500 focus:outline-none focus:border-rose-500"
              />
            </div>
          </div>

          {/* 2. YouTube Data API Key */}
          <div className="p-6 rounded-2xl bg-[#150f14] border border-white/5 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-rose-500/10 text-rose-400 flex items-center justify-center">
                <YoutubeIcon className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-white">YouTube Channel Finder — Google API Key</h2>
                <p className="text-xs text-neutral-400">Used for: Channel Finder and YouTube bulk lists</p>
              </div>
            </div>

            <div className="text-[11px] text-neutral-400 space-y-1.5 pl-1">
              <p>1. Open Google Cloud Console and enable <strong>YouTube Data API v3</strong>.</p>
              <p>2. Create Credentials → API Key (starts with <code className="text-white font-mono">AIza...</code>).</p>
            </div>

            <input
              type="text"
              value={ytApiKey}
              onChange={(e) => setYtApiKey(e.target.value)}
              placeholder="AIzaSy••••••••••••••••"
              className="w-full p-2.5 rounded-xl bg-black/40 border border-white/10 text-xs font-mono text-white placeholder-neutral-500 focus:outline-none focus:border-rose-500"
            />
          </div>

          {/* 3. YouTube Scheduler OAuth Credentials */}
          <div className="p-6 rounded-2xl bg-[#150f14] border border-white/5 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-rose-500/10 text-rose-400 flex items-center justify-center">
                <KeyRound className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-white">YouTube Scheduler — Google Client ID & Secret</h2>
                <p className="text-xs text-neutral-400">Used for: Connecting your YouTube channels for uploads</p>
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-[11px] text-neutral-400 mb-1">Authorized JavaScript Origin</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    readOnly
                    value={origin}
                    className="flex-1 p-2 rounded-lg bg-black/40 border border-white/10 text-xs font-mono text-neutral-300"
                  />
                  <button
                    type="button"
                    onClick={() => copyToClipboard(origin)}
                    className="p-2 rounded-lg bg-white/[0.04] text-neutral-300 hover:text-white"
                  >
                    <Copy className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-[11px] text-neutral-400 mb-1">Authorized Redirect URI</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    readOnly
                    value={`${origin}/api/public/youtube/callback`}
                    className="flex-1 p-2 rounded-lg bg-black/40 border border-white/10 text-xs font-mono text-neutral-300"
                  />
                  <button
                    type="button"
                    onClick={() => copyToClipboard(`${origin}/api/public/youtube/callback`)}
                    className="p-2 rounded-lg bg-white/[0.04] text-neutral-300 hover:text-white"
                  >
                    <Copy className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
                <div>
                  <label className="block text-[11px] text-neutral-400 mb-1">Client ID</label>
                  <input
                    type="text"
                    value={googleClientId}
                    onChange={(e) => setGoogleClientId(e.target.value)}
                    placeholder="xxxx.apps.googleusercontent.com"
                    className="w-full p-2.5 rounded-xl bg-black/40 border border-white/10 text-xs font-mono text-white placeholder-neutral-500 focus:outline-none focus:border-rose-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-neutral-400 mb-1">Client Secret</label>
                  <input
                    type="password"
                    value={googleClientSecret}
                    onChange={(e) => setGoogleClientSecret(e.target.value)}
                    placeholder="GOCSPX-••••••••"
                    className="w-full p-2.5 rounded-xl bg-black/40 border border-white/10 text-xs font-mono text-white placeholder-neutral-500 focus:outline-none focus:border-rose-500"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* 3b. Meta / Facebook App OAuth Credentials */}
          <div className="p-6 rounded-2xl bg-[#150f14] border border-white/5 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-[#1877f2]/15 text-[#4e9af7] flex items-center justify-center">
                <FacebookIcon className="w-5 h-5 fill-current" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-white">Facebook Scheduler — Meta App ID & Secret</h2>
                <p className="text-xs text-neutral-400">Used for: 1-click OAuth Page connection (optional if pasting Graph Explorer tokens)</p>
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-[11px] text-neutral-400 mb-1">Valid OAuth Redirect URI</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    readOnly
                    value={`${origin}/api/public/facebook/callback`}
                    className="flex-1 p-2 rounded-lg bg-black/40 border border-white/10 text-xs font-mono text-neutral-300"
                  />
                  <button
                    type="button"
                    onClick={() => copyToClipboard(`${origin}/api/public/facebook/callback`)}
                    className="p-2 rounded-lg bg-white/[0.04] text-neutral-300 hover:text-white"
                  >
                    <Copy className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="block text-[11px] text-neutral-400 mb-1">Meta App ID</label>
                  <input
                    type="text"
                    value={fbAppId}
                    onChange={(e) => setFbAppId(e.target.value)}
                    placeholder="123456789012345"
                    className="w-full p-2.5 rounded-xl bg-black/40 border border-white/10 text-xs font-mono text-white placeholder-neutral-500 focus:outline-none focus:border-rose-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-neutral-400 mb-1">Meta App Secret</label>
                  <input
                    type="password"
                    value={fbAppSecret}
                    onChange={(e) => setFbAppSecret(e.target.value)}
                    placeholder="••••••••••••••••"
                    className="w-full p-2.5 rounded-xl bg-black/40 border border-white/10 text-xs font-mono text-white placeholder-neutral-500 focus:outline-none focus:border-rose-500"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* 4. ElevenLabs Voice Cloning Key */}
          <div className="p-6 rounded-2xl bg-[#150f14] border border-white/5 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-rose-500/10 text-rose-400 flex items-center justify-center">
                <Mic className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-white">AI Voice & Voice Cloning — ElevenLabs</h2>
                <p className="text-xs text-neutral-400">Used for: Video Editor custom voice cloning & studio speech</p>
              </div>
            </div>

            <input
              type="password"
              value={elevenLabsKey}
              onChange={(e) => setElevenLabsKey(e.target.value)}
              placeholder="sk_••••••••••••••••"
              className="w-full p-2.5 rounded-xl bg-black/40 border border-white/10 text-xs font-mono text-white placeholder-neutral-500 focus:outline-none focus:border-rose-500"
            />
          </div>

          {/* Save Button */}
          <button
            type="submit"
            className="w-full py-3.5 rounded-xl bg-gradient-to-r from-rose-500 to-rose-600 hover:from-rose-600 hover:to-rose-700 text-white font-semibold text-xs shadow-glow-sm transition"
          >
            Save All Credentials
          </button>
        </form>
      </div>
    </DashboardLayout>
  );
}
