"use client";

import { useEffect, useState } from "react";
import {
  KeyRound,
  ChevronDown,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Trash2,
  Plus,
  Loader2,
  RefreshCw,
} from "lucide-react";
import {
  GeminiKeyEntry,
  getAppState,
  maskApiKey,
  saveAppState,
} from "@/lib/store";

interface GeminiKeysPanelProps {
  defaultOpen?: boolean;
  onNotify?: (type: "success" | "error" | "info", text: string) => void;
}

export function GeminiKeysPanel({
  defaultOpen = true,
  onNotify,
}: GeminiKeysPanelProps) {
  const [keys, setKeys] = useState<GeminiKeyEntry[]>([]);
  const [open, setOpen] = useState<boolean>(defaultOpen);
  const [inputKey, setInputKey] = useState("");
  const [busy, setBusy] = useState(false);

  const syncFromStore = () => {
    const state = getAppState();
    const list: GeminiKeyEntry[] = [...(state.apiKeys.gemini_keys || [])];
    const legacy = state.apiKeys.gemini_api_key?.trim();
    if (legacy && !list.some((k) => k.key === legacy)) {
      list.unshift({
        key: legacy,
        masked: maskApiKey(legacy),
        status: "ok",
        message: "Saved in Settings",
      });
    }
    setKeys(list);
    if (list.length === 0) setOpen(true);
  };

  useEffect(() => {
    const t = window.setTimeout(syncFromStore, 0);
    window.addEventListener("app_state_updated", syncFromStore);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener("app_state_updated", syncFromStore);
    };
  }, []);

  const persistKeys = (nextKeys: GeminiKeyEntry[]) => {
    const state = getAppState();
    state.apiKeys.gemini_keys = nextKeys;
    state.apiKeys.gemini_api_key =
      nextKeys.find((k) => k.status === "ok")?.key || nextKeys[0]?.key || "";
    saveAppState(state);
    setKeys(nextKeys);
  };

  const handleSaveKey = async () => {
    const trimmed = inputKey.trim();
    if (!trimmed) return;
    if (keys.some((k) => k.key === trimmed)) {
      onNotify?.("info", "This Gemini key is already added.");
      setInputKey("");
      return;
    }

    setBusy(true);
    try {
      const res = await fetch("/api/ai-clipper/validate-key", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key: trimmed }),
      });
      const data = await res.json();
      const result = data?.results?.[0] as GeminiKeyEntry | undefined;

      const entry: GeminiKeyEntry = result || {
        key: trimmed,
        masked: maskApiKey(trimmed),
        status: "bad",
        message: "Verification failed",
      };

      const next = [...keys, entry];
      persistKeys(next);
      setInputKey("");

      if (entry.status === "ok") {
        onNotify?.("success", "Gemini API key connected!");
      } else {
        onNotify?.("error", entry.message || "Key check failed");
      }
    } catch (err) {
      onNotify?.(
        "error",
        err instanceof Error ? err.message : "Failed to verify Gemini key"
      );
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteKey = (idx: number) => {
    const next = keys.filter((_, i) => i !== idx);
    persistKeys(next);
  };

  const handleRecheckAll = async () => {
    if (keys.length === 0) return;
    setBusy(true);
    try {
      const res = await fetch("/api/ai-clipper/validate-key", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ keys: keys.map((k) => k.key) }),
      });
      const data = await res.json();
      if (Array.isArray(data?.results)) {
        persistKeys(data.results);
        onNotify?.("info", "Re-checked all Gemini API keys.");
      }
    } catch (err) {
      onNotify?.(
        "error",
        err instanceof Error ? err.message : "Failed to re-check keys"
      );
    } finally {
      setBusy(false);
    }
  };

  const renderStatusIcon = (status: GeminiKeyEntry["status"]) => {
    if (status === "ok") {
      return <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />;
    }
    if (status === "limit") {
      return <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />;
    }
    return <XCircle className="w-3.5 h-3.5 text-rose-500 shrink-0" />;
  };

  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center gap-2 text-xs font-semibold text-white"
      >
        <KeyRound className="w-4 h-4 text-rose-500 shrink-0" />
        <span>Free Gemini API key</span>
        <span className="ml-auto flex items-center gap-1.5">
          {keys.map((k, idx) => (
            <span key={idx} title={k.message || k.status}>
              {renderStatusIcon(k.status)}
            </span>
          ))}
          <ChevronDown
            className={`w-4 h-4 text-neutral-400 transition-transform ${
              open ? "rotate-180" : ""
            }`}
          />
        </span>
      </button>

      {open && (
        <div className="mt-3 space-y-2.5">
          {keys.map((item, idx) => (
            <div
              key={item.key + idx}
              className="flex items-center gap-2 rounded-lg border border-white/10 bg-black/40 px-2.5 py-1.5 text-[11px]"
            >
              {renderStatusIcon(item.status)}
              <span className="font-mono text-neutral-200">{item.masked}</span>
              <span className="text-neutral-400 truncate">
                {item.status === "ok"
                  ? "Connected"
                  : item.status === "limit"
                    ? "Limit"
                    : "Invalid"}
              </span>
              <button
                type="button"
                disabled={busy}
                onClick={() => handleDeleteKey(idx)}
                title="Remove key"
                className="ml-auto p-1 rounded text-neutral-400 hover:text-rose-400 transition"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}

          <div className="flex gap-2">
            <input
              type="password"
              value={inputKey}
              onChange={(e) => setInputKey(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  void handleSaveKey();
                }
              }}
              placeholder={
                keys.length > 0 ? "Add another key (AQ.. / AIza..)" : "AQ.. / AIza.."
              }
              className="flex-1 min-w-0 px-3 py-2 rounded-lg bg-black/40 border border-white/10 text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-rose-500 transition"
            />
            <button
              type="button"
              onClick={() => void handleSaveKey()}
              disabled={busy || !inputKey.trim()}
              className="px-3.5 py-2 rounded-lg bg-rose-600/80 hover:bg-rose-600 text-white text-xs font-semibold transition flex items-center gap-1 disabled:opacity-40 shrink-0"
            >
              {busy ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : keys.length > 0 ? (
                <Plus className="w-3.5 h-3.5" />
              ) : null}
              Save
            </button>
          </div>

          {keys.length > 0 && (
            <button
              type="button"
              onClick={() => void handleRecheckAll()}
              disabled={busy}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-white/10 bg-white/[0.03] hover:bg-white/[0.07] text-[11px] text-neutral-300 transition"
            >
              <RefreshCw className={`w-3 h-3 ${busy ? "animate-spin" : ""}`} />
              Re-check all
            </button>
          )}

          <p className="text-[11px] text-neutral-400 leading-relaxed">
            Ek dafa add karein — website ke har Gemini wale tool mein yahi keys use hongi.
          </p>
          <a
            href="https://aistudio.google.com/app/apikey"
            target="_blank"
            rel="noreferrer"
            className="block text-[11px] text-rose-400 hover:text-rose-300 underline"
          >
            Get a free key from Google AI Studio
          </a>
        </div>
      )}
    </div>
  );
}
