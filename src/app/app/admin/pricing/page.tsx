"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { getPlatformConfig, PlatformConfig } from "@/lib/config";
import { adminSavePricingPlans } from "@/lib/adminStore";
import { ArrowLeft, CheckCircle2, AlertCircle, Save } from "lucide-react";

export default function AdminPricingPage() {
  const [config, setConfig] = useState<PlatformConfig>(() => getPlatformConfig());
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  useEffect(() => {
    const sync = () => setConfig(getPlatformConfig());
    window.addEventListener("platform_config_updated", sync);
    return () => window.removeEventListener("platform_config_updated", sync);
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const res = await adminSavePricingPlans(config);
    setSaving(false);

    if (!res.ok) {
      setMessage({ type: "error", text: res.error || "Failed to save pricing" });
    } else {
      setMessage({
        type: "success",
        text: res.live
          ? "Pricing plans saved to Supabase database!"
          : "Pricing packages updated locally (Demo Mode)!",
      });
    }
    setTimeout(() => setMessage(null), 3500);
  };

  return (
    <DashboardLayout>
      <div className="space-y-8 max-w-4xl">
        <Link
          href="/app/admin"
          className="inline-flex items-center gap-2 text-xs text-rose-400 hover:underline"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Admin Center
        </Link>

        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            Pricing & Plans Configuration
          </h1>
          <p className="text-xs text-neutral-400 mt-1">
            Configure the 3 public subscription tiers, prices, and token rewards. Changes take effect across the landing page and wallet.
          </p>
        </div>

        {message && (
          <div
            className={`p-4 rounded-xl border text-xs flex items-center gap-2 ${
              message.type === "success"
                ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-400"
                : "bg-rose-500/10 border-rose-500/30 text-rose-400"
            }`}
          >
            {message.type === "success" ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{message.text}</span>
          </div>
        )}

        <form onSubmit={handleSave} className="space-y-6">
          {(["basic", "pro", "ultra"] as const).map((tier, index) => {
            const plan = config.plans[tier];
            return (
              <div
                key={tier}
                className={`p-6 rounded-2xl bg-[#150f14] border space-y-4 ${
                  tier === "pro" ? "border-rose-500/30 shadow-glow-sm" : "border-white/5"
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <h2 className="text-sm font-bold text-white">
                      Tier {index + 1}: {plan.name} Plan
                    </h2>
                    {tier === "pro" && (
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-500 text-white uppercase">
                        Featured
                      </span>
                    )}
                  </div>
                  <span className="text-xs font-mono text-rose-400 font-bold">${plan.price}</span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-neutral-300 mb-1">Plan Name</label>
                    <input
                      type="text"
                      value={plan.name}
                      onChange={(e) =>
                        setConfig({
                          ...config,
                          plans: {
                            ...config.plans,
                            [tier]: { ...plan, name: e.target.value },
                          },
                        })
                      }
                      className="w-full p-2.5 rounded-xl bg-black/40 border border-white/10 text-xs text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-neutral-300 mb-1">Price (USD $)</label>
                    <input
                      type="number"
                      min={1}
                      value={plan.price}
                      onChange={(e) =>
                        setConfig({
                          ...config,
                          plans: {
                            ...config.plans,
                            [tier]: { ...plan, price: Number(e.target.value) },
                          },
                        })
                      }
                      className="w-full p-2.5 rounded-xl bg-black/40 border border-white/10 text-xs text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-neutral-300 mb-1">Tokens Included</label>
                    <input
                      type="number"
                      min={1}
                      value={plan.tokens}
                      onChange={(e) =>
                        setConfig({
                          ...config,
                          plans: {
                            ...config.plans,
                            [tier]: { ...plan, tokens: Number(e.target.value) },
                          },
                        })
                      }
                      className="w-full p-2.5 rounded-xl bg-black/40 border border-white/10 text-xs text-white"
                    />
                  </div>
                </div>
              </div>
            );
          })}

          <button
            type="submit"
            disabled={saving}
            className="w-full py-3.5 rounded-xl bg-gradient-to-r from-rose-500 to-rose-600 hover:from-rose-600 hover:to-rose-700 text-white font-semibold text-xs shadow-glow-sm transition flex items-center justify-center gap-2 disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            {saving ? "Saving Pricing..." : "Save Pricing Configuration"}
          </button>
        </form>
      </div>
    </DashboardLayout>
  );
}
