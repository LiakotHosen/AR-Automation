"use client";

import { useEffect, useState } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { getAppState, saveAppState } from "@/lib/store";
import { FbPage } from "@/lib/supabase";
import {
  Plus,
  Trash2,
  Copy,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ExternalLink,
} from "lucide-react";
import { FacebookIcon } from "@/components/icons/SocialIcons";

export default function PagesPage() {
  const [state, setState] = useState(getAppState());
  const [tokens, setTokens] = useState([""]);
  const [loading, setLoading] = useState(false);
  const [oauthLoading, setOauthLoading] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const syncPagesFromServer = async () => {
    try {
      const res = await fetch("/api/facebook/pages", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data.pages) && data.pages.length > 0) {
        const current = getAppState();
        const merged = new Map<string, FbPage>();
        for (const p of current.fbPages) {
          if (p.access_token && p.access_token !== "[sealed]") {
            merged.set(p.page_id, p);
          }
        }
        for (const p of data.pages) {
          merged.set(p.page_id, {
            id: p.id,
            account_id: p.account_id,
            page_id: p.page_id,
            name: p.name,
            category: p.category || "Page",
            followers_count: p.followers_count || 0,
            picture_url: p.picture_url,
            access_token: "[sealed]",
            is_connected: true,
          });
        }
        current.fbPages = Array.from(merged.values());
        saveAppState(current);
      }
    } catch {
      // Ignore sync errors
    }
  };

  useEffect(() => {
    const update = () => setState(getAppState());
    update();
    void syncPagesFromServer();

    const params = new URLSearchParams(window.location.search);
    const connected = params.get("connected");
    const imported = params.get("imported") || "1";
    const errParam = params.get("error");
    const timer = window.setTimeout(() => {
      if (connected === "1") {
        setMessage({
          type: "success",
          text: `Facebook connected! Imported ${imported} real page(s) via Meta OAuth.`,
        });
        window.history.replaceState({}, "", "/app/pages");
      } else if (errParam) {
        setMessage({ type: "error", text: errParam });
        window.history.replaceState({}, "", "/app/pages");
      }
    }, 0);

    window.addEventListener("app_state_updated", update);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("app_state_updated", update);
    };
  }, []);

  const handleAddTokenRow = () => {
    setTokens([...tokens, ""]);
  };

  const handleTokenChange = (index: number, val: string) => {
    const updated = [...tokens];
    updated[index] = val;
    setTokens(updated);
  };

  const handleConnectWithOAuth = async () => {
    const current = getAppState();
    const appId = current.apiKeys.fb_app_id?.trim() || "";
    const appSecret = current.apiKeys.fb_app_secret?.trim() || "";

    if (!appId || !appSecret) {
      setMessage({
        type: "error",
        text: "Meta App ID & Secret are not configured in Settings yet. Save them in Settings first, or paste a Graph API Explorer EAAG token below.",
      });
      return;
    }

    setOauthLoading(true);
    setMessage(null);
    try {
      const res = await fetch("/api/facebook/oauth/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ appId, appSecret }),
      });
      const data = await res.json();
      if (!res.ok || !data.authUrl) {
        throw new Error(data.error || "Failed to start Facebook OAuth.");
      }
      window.location.href = data.authUrl;
    } catch (err) {
      setMessage({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to start Facebook OAuth.",
      });
      setOauthLoading(false);
    }
  };

  const handleConnectAccounts = async () => {
    const validTokens = tokens.map((t) => t.trim()).filter((t) => t.length > 0);
    if (validTokens.length === 0) {
      setMessage({
        type: "error",
        text: "Please enter at least one Meta Graph API token (EAAG...)",
      });
      return;
    }

    setLoading(true);
    setMessage(null);

    try {
      const res = await fetch("/api/facebook/pages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tokens: validTokens }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Meta Graph API rejected token.");
      }

      const currentState = getAppState();
      const byPageId = new Map<string, FbPage>();
      for (const existing of currentState.fbPages) {
        byPageId.set(existing.page_id, existing);
      }
      for (const p of data.pages || []) {
        byPageId.set(p.page_id, {
          id: p.id,
          account_id: p.account_id,
          page_id: p.page_id,
          name: p.name,
          category: p.category || "Page",
          followers_count: p.followers_count || 0,
          picture_url: p.picture_url,
          access_token: "[sealed]",
          is_connected: true,
        });
      }
      currentState.fbPages = Array.from(byPageId.values());
      saveAppState(currentState);
      setTokens([""]);
      setMessage({
        type: "success",
        text: `Verified & imported ${data.importedCount} real Facebook Page(s)! Page tokens are sealed in an HttpOnly cookie.`,
      });
    } catch (err) {
      setMessage({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to validate token with Meta Graph API.",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleRemovePage = async (page: FbPage) => {
    try {
      await fetch(`/api/facebook/pages?pageId=${encodeURIComponent(page.page_id)}`, {
        method: "DELETE",
      });
    } catch {
      // Ignore network error and remove locally
    }
    const currentState = getAppState();
    currentState.fbPages = currentState.fbPages.filter(
      (p) => p.id !== page.id && p.page_id !== page.page_id
    );
    saveAppState(currentState);
  };

  return (
    <DashboardLayout>
      <div className="space-y-8 max-w-5xl">
        {/* Page Title */}
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            Facebook Page Manager
          </h1>
          <p className="text-xs text-neutral-400 mt-1">
            Connect via Meta OAuth or paste a Graph API Explorer token — real pages are verified & sealed securely on the server.
          </p>
        </div>

        {message && (
          <div
            className={`p-4 rounded-xl text-xs flex items-center gap-2 ${
              message.type === "success"
                ? "bg-emerald-500/10 border border-emerald-500/30 text-emerald-400"
                : "bg-rose-500/10 border border-rose-500/30 text-rose-400"
            }`}
          >
            {message.type === "success" ? (
              <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
            )}
            <span>{message.text}</span>
          </div>
        )}

        {/* 1. Setup Facebook App Card */}
        <div className="p-8 rounded-2xl bg-[#150f14] border border-white/5 text-center flex flex-col items-center justify-center">
          <div className="w-12 h-12 rounded-full bg-gradient-to-tr from-rose-600 to-rose-400 flex items-center justify-center text-white mb-4 shadow-glow-sm">
            <FacebookIcon className="w-6 h-6 fill-white" />
          </div>
          <h2 className="text-base font-bold text-white mb-1">Facebook App Integration</h2>
          <p className="text-xs text-neutral-400 max-w-md mb-6 leading-relaxed">
            Configure your own Meta Facebook App (App ID & Secret in Settings) for 1-click OAuth, or use a Graph API Explorer token below.
          </p>
          <a
            href="/app/settings"
            className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-rose-500 to-rose-600 hover:from-rose-600 hover:to-rose-700 text-white font-semibold text-xs shadow-glow-sm transition"
          >
            Setup Facebook App
          </a>
        </div>

        {/* 2. Connect with Facebook Browser */}
        <div className="p-6 rounded-2xl bg-[#150f14] border border-white/5 space-y-3">
          <h2 className="text-sm font-bold text-white">Connect with Facebook OAuth</h2>
          <p className="text-xs text-neutral-400 leading-relaxed">
            Approve <code className="text-white">pages_show_list</code> and <code className="text-white">pages_manage_posts</code> in Facebook to automatically import your Pages with long-lived tokens.
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              onClick={handleConnectWithOAuth}
              disabled={oauthLoading}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-rose-500 to-rose-600 hover:from-rose-600 hover:to-rose-700 text-white font-semibold text-xs shadow-glow-sm transition flex items-center gap-2 disabled:opacity-50"
            >
              {oauthLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <FacebookIcon className="w-4 h-4 fill-white" />
              )}
              Continue with Facebook
            </button>
            <a
              href="https://developers.facebook.com/tools/explorer/"
              target="_blank"
              rel="noreferrer"
              className="px-5 py-2.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-neutral-200 font-semibold text-xs transition flex items-center gap-2"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Open Graph API Explorer
            </a>
            <button
              onClick={() => {
                navigator.clipboard.writeText(window.location.origin + "/app/pages");
                setMessage({ type: "success", text: "Page Manager link copied!" });
              }}
              className="px-5 py-2.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-neutral-200 font-semibold text-xs transition flex items-center gap-2"
            >
              <Copy className="w-3.5 h-3.5" />
              Copy Link
            </button>
          </div>
        </div>

        {/* 3. Access Tokens Input (EAAG...) */}
        <div className="p-6 rounded-2xl bg-[#150f14] border border-white/5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-white">Access tokens ({tokens.length})</h2>
            <button
              onClick={handleAddTokenRow}
              className="px-3 py-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-xs font-medium text-neutral-300 flex items-center gap-1.5 transition"
            >
              <Plus className="w-3.5 h-3.5" />
              Add another account
            </button>
          </div>

          <div className="space-y-3">
            {tokens.map((token, index) => (
              <div key={index} className="flex gap-2">
                <span className="text-xs font-mono text-neutral-500 pt-3">{index + 1}.</span>
                <textarea
                  rows={2}
                  value={token}
                  onChange={(e) => handleTokenChange(index, e.target.value)}
                  placeholder="Account or Page token — EAAG..."
                  className="flex-1 p-3 rounded-xl bg-black/40 border border-white/10 text-xs font-mono text-white placeholder-neutral-500 focus:outline-none focus:border-rose-500 transition"
                ></textarea>
              </div>
            ))}
          </div>

          <div className="p-4 rounded-xl bg-black/30 border border-white/5 text-[11px] text-neutral-400 leading-relaxed">
            Get tokens from Meta&apos;s Graph API Explorer. You <strong className="text-rose-400">MUST tick</strong>{" "}
            <code className="text-white bg-white/10 px-1 py-0.5 rounded">pages_manage_posts</code> (needed to post videos, photos and text), plus{" "}
            <code className="text-white bg-white/10 px-1 py-0.5 rounded">pages_show_list</code> and{" "}
            <code className="text-white bg-white/10 px-1 py-0.5 rounded">pages_read_engagement</code>. Tokens are verified live against Graph API and stored encrypted in an HttpOnly cookie.
          </div>

          <button
            onClick={handleConnectAccounts}
            disabled={loading}
            className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-rose-500 to-rose-600 hover:from-rose-600 hover:to-rose-700 text-white font-semibold text-xs shadow-glow-sm transition disabled:opacity-50 flex items-center gap-2"
          >
            {loading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            {loading ? "Verifying with Meta Graph API..." : "Connect & Verify Pages"}
          </button>
        </div>

        {/* 4. Saved Accounts & Pages List */}
        <div className="p-6 rounded-2xl bg-[#150f14] border border-white/5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-white">
              Imported Pages ({state.fbPages.length})
            </h2>
          </div>

          {state.fbPages.length === 0 ? (
            <p className="text-xs text-neutral-400 py-4 text-center">
              No pages connected yet. Paste your EAAG token above or connect with Facebook OAuth.
            </p>
          ) : (
            <div className="space-y-3">
              {state.fbPages.map((page) => (
                <div
                  key={page.id}
                  className="p-4 rounded-xl bg-black/40 border border-white/5 flex items-center justify-between"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-[#1877f2]/20 border border-[#1877f2]/30 flex items-center justify-center text-[#1877f2] overflow-hidden">
                      {page.picture_url ? (
                        <img src={page.picture_url} alt={page.name} className="w-full h-full object-cover" />
                      ) : (
                        <FacebookIcon className="w-5 h-5 fill-current" />
                      )}
                    </div>
                    <div>
                      <p className="text-xs font-bold text-white">{page.name}</p>
                      <p className="text-[10px] text-neutral-400">
                        Page ID: {page.page_id} • Category: {page.category || "General"} •{" "}
                        {page.followers_count.toLocaleString()} followers
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                      Active
                    </span>
                    <button
                      onClick={() => void handleRemovePage(page)}
                      className="p-2 rounded-lg text-neutral-500 hover:text-rose-400 hover:bg-rose-500/10 transition"
                      title="Remove Page"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}
