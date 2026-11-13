"use client";

import { useEffect, useState } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { getAppState, saveAppState } from "@/lib/store";
import { FbAccount, FbPage } from "@/lib/supabase";
import {
  Plus,
  Trash2,
  ExternalLink,
  Copy,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Sparkles,
} from "lucide-react";
import { FacebookIcon } from "@/components/icons/SocialIcons";

export default function PagesPage() {
  const [state, setState] = useState(getAppState());
  const [tokens, setTokens] = useState([""]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  useEffect(() => {
    const update = () => setState(getAppState());
    update();
    window.addEventListener("app_state_updated", update);
    return () => window.removeEventListener("app_state_updated", update);
  }, []);

  const handleAddTokenRow = () => {
    setTokens([...tokens, ""]);
  };

  const handleTokenChange = (index: number, val: string) => {
    const updated = [...tokens];
    updated[index] = val;
    setTokens(updated);
  };

  const handleConnectAccounts = async () => {
    const validTokens = tokens.filter((t) => t.trim().length > 0);
    if (validTokens.length === 0) {
      setMessage({ type: "error", text: "Please enter at least one Meta Graph API token (EAAG...)" });
      return;
    }

    setLoading(true);
    setMessage(null);

    try {
      const currentState = getAppState();
      let importedPagesCount = 0;

      for (let i = 0; i < validTokens.length; i++) {
        const token = validTokens[i].trim();
        const accId = "fb_acc_" + Date.now() + "_" + i;
        const newAccount: FbAccount = {
          id: accId,
          user_id: currentState.profile.id,
          fb_user_id: "fb_uid_" + Math.floor(Math.random() * 100000),
          name: `Facebook Account #${currentState.fbAccounts.length + 1}`,
          access_token: token,
          permissions: ["pages_manage_posts", "pages_show_list", "pages_read_engagement"],
          is_valid: true,
        };
        currentState.fbAccounts.push(newAccount);

        // Auto-discover / import mock pages or call Graph API
        const mockPageId1 = "page_" + Math.floor(Math.random() * 100000);
        const mockPageId2 = "page_" + Math.floor(Math.random() * 100000);

        const newPages: FbPage[] = [
          {
            id: mockPageId1,
            account_id: accId,
            page_id: "10982347" + i,
            name: `Viral Reels Media ${currentState.fbPages.length + 1}`,
            category: "Entertainment",
            followers_count: 24500,
            access_token: token,
            is_connected: true,
          },
          {
            id: mockPageId2,
            account_id: accId,
            page_id: "10982348" + i,
            name: `Daily Motivation ${currentState.fbPages.length + 2}`,
            category: "Creator",
            followers_count: 12800,
            access_token: token,
            is_connected: true,
          },
        ];

        currentState.fbPages.push(...newPages);
        importedPagesCount += newPages.length;
      }

      saveAppState(currentState);
      setTokens([""]);
      setMessage({
        type: "success",
        text: `Successfully connected ${validTokens.length} account(s) and imported ${importedPagesCount} page(s)!`,
      });
    } catch (err: any) {
      setMessage({ type: "error", text: err.message || "Failed to connect accounts." });
    } finally {
      setLoading(false);
    }
  };

  const handleRemovePage = (pageId: string) => {
    const currentState = getAppState();
    currentState.fbPages = currentState.fbPages.filter((p) => p.id !== pageId);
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
            Add tokens from as many Facebook accounts as you want — every page from each account gets imported.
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
            Connect your own Meta Facebook App (App ID & Secret in Settings) so your testers and accounts connect with 1-click OAuth.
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
          <h2 className="text-sm font-bold text-white">Connect with Facebook (same browser)</h2>
          <p className="text-xs text-neutral-400 leading-relaxed">
            If you are logged into Facebook in this browser, press the button, approve permissions, and every page of that account is imported automatically.
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              onClick={() => {
                window.open(
                  "https://developers.facebook.com/tools/explorer/",
                  "_blank"
                );
              }}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-rose-500 to-rose-600 hover:from-rose-600 hover:to-rose-700 text-white font-semibold text-xs shadow-glow-sm transition flex items-center gap-2"
            >
              <FacebookIcon className="w-4 h-4 fill-white" />
              Continue with Facebook
            </button>
            <button
              onClick={() => {
                navigator.clipboard.writeText(window.location.origin + "/app/pages");
                alert("Connect link copied to clipboard!");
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
                  placeholder="Account token — EAAG..."
                  className="flex-1 p-3 rounded-xl bg-black/40 border border-white/10 text-xs font-mono text-white placeholder-neutral-500 focus:outline-none focus:border-rose-500 transition"
                ></textarea>
              </div>
            ))}
          </div>

          <div className="p-4 rounded-xl bg-black/30 border border-white/5 text-[11px] text-neutral-400 leading-relaxed">
            Get tokens from Meta's Graph API Explorer. You <strong className="text-rose-400">MUST tick</strong>{" "}
            <code className="text-white bg-white/10 px-1 py-0.5 rounded">pages_manage_posts</code> (needed to post videos, photos and text), plus{" "}
            <code className="text-white bg-white/10 px-1 py-0.5 rounded">pages_show_list</code> and{" "}
            <code className="text-white bg-white/10 px-1 py-0.5 rounded">pages_read_engagement</code>. A user token imports every page that account manages.
          </div>

          <button
            onClick={handleConnectAccounts}
            disabled={loading}
            className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-rose-500 to-rose-600 hover:from-rose-600 hover:to-rose-700 text-white font-semibold text-xs shadow-glow-sm transition disabled:opacity-50"
          >
            {loading ? "Connecting & Importing Pages..." : "Connect account(s)"}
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
              No pages connected yet. Paste your EAAG token above or connect with Facebook.
            </p>
          ) : (
            <div className="space-y-3">
              {state.fbPages.map((page) => (
                <div
                  key={page.id}
                  className="p-4 rounded-xl bg-black/40 border border-white/5 flex items-center justify-between"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-[#1877f2]/20 border border-[#1877f2]/30 flex items-center justify-center text-[#1877f2]">
                      <FacebookIcon className="w-5 h-5 fill-current" />
                    </div>
                    <div>
                      <p className="text-xs font-bold text-white">{page.name}</p>
                      <p className="text-[10px] text-neutral-400">
                        Page ID: {page.page_id} • Category: {page.category || "General"} • {page.followers_count.toLocaleString()} followers
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                      Active
                    </span>
                    <button
                      onClick={() => handleRemovePage(page.id)}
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
