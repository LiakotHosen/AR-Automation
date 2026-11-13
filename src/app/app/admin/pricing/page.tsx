"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { getPlatformConfig, savePlatformConfig, PlatformConfig } from "@/lib/config";
import {
  CreditCard,
  ArrowLeft,
  CheckCircle2,
  DollarSign,
  Coins,
  Save,
} from "lucide-react";

export default function AdminPricingPage() {
  const [config, setConfig] = useState<PlatformConfig>(getPlatformConfig());
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    setConfig(getPlatformConfig());
  }, []);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    savePlatformConfig(config);
    setMessage("Pricing packages and token allocations updated successfully!");
    setTimeout(() => setMessage(null), 3000);
  };

  return (
    <DashboardLayout>
      <div className="space-y-8 max-w-4xl">
        {/* Navigation Breadcrumb */}
        <Link
          href="/app/admin"
          className="inline-flex items-center gap-2 text-xs text-rose-400 hover:underline"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Admin Center
        </Link>

        {/* Title */}
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            Pricing & Plans Configuration
          </h1>
          <p className="text-xs text-neutral-400 mt-1">
            Configure the 3 public subscription tiers, prices, and token rewards. Changes take effect instantly across the landing page and wallet.
          </p>
        </div>

        {message && (
          <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" />
            <span>{message}</span>
          </div>
        )}

        <form onSubmit={handleSave} className="space-y-6">
          {/* 1. Basic Plan */}
          <div className="p-6 rounded-2xl bg-[#150f14] border border-white/5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-white">Tier 1: Basic Plan</h2>
              <span className="text-xs font-mono text-rose-400 font-bold">${config.plans.basic.price}</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-neutral-300 mb-1">Plan Name</label>
                <input
                  type="text"
                  value={config.plans.basic.name}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      plans: {
                        ...config.plans,
                        basic: { ...config.plans.basic, name: e.target.value },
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
                  value={config.plans.basic.price}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      plans: {
                        ...config.plans,
                        basic: { ...config.plans.basic, price: Number(e.target.value) },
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
                  value={config.plans.basic.tokens}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      plans: {
                        ...config.plans,
                        basic: { ...config.plans.basic, tokens: Number(e.target.value) },
                      },
                    })
                  }
                  className="w-full p-2.5 rounded-xl bg-black/40 border border-white/10 text-xs text-white"
                />
              </div>
            </div>
          </div>

          {/* 2. Pro Plan */}
          <div className="p-6 rounded-2xl bg-[#150f14] border border-rose-500/30 space-y-4 shadow-glow-sm">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-bold text-white">Tier 2: Pro Plan</h2>
                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-500 text-white uppercase">
                  Featured
                </span>
              </div>
              <span className="text-xs font-mono text-rose-400 font-bold">${config.plans.pro.price}</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-neutral-300 mb-1">Plan Name</label>
                <input
                  type="text"
                  value={config.plans.pro.name}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      plans: {
                        ...config.plans,
                        pro: { ...config.plans.pro, name: e.target.value },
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
                  value={config.plans.pro.price}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      plans: {
                        ...config.plans,
                        pro: { ...config.plans.pro, price: Number(e.target.value) },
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
                  value={config.plans.pro.tokens}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      plans: {
                        ...config.plans,
                        pro: { ...config.plans.pro, tokens: Number(e.target.value) },
                      },
                    })
                  }
                  className="w-full p-2.5 rounded-xl bg-black/40 border border-white/10 text-xs text-white"
                />
              </div>
            </div>
          </div>

          {/* 3. Ultra Pro Plan */}
          <div className="p-6 rounded-2xl bg-[#150f14] border border-white/5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-white">Tier 3: Ultra Pro Plan</h2>
              <span className="text-xs font-mono text-rose-400 font-bold">${config.plans.ultra.price}</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-neutral-300 mb-1">Plan Name</label>
                <input
                  type="text"
                  value={config.plans.ultra.name}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      plans: {
                        ...config.plans,
                        ultra: { ...config.plans.ultra, name: e.target.value },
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
                  value={config.plans.ultra.price}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      plans: {
                        ...config.plans,
                        ultra: { ...config.plans.ultra, price: Number(e.target.value) },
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
                  value={config.plans.ultra.tokens}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      plans: {
                        ...config.plans,
                        ultra: { ...config.plans.ultra, tokens: Number(e.target.value) },
                      },
                    })
                  }
                  className="w-full p-2.5 rounded-xl bg-black/40 border border-white/10 text-xs text-white"
                />
              </div>
            </div>
          </div>

          {/* Save Button */}
          <button
            type="submit"
            className="w-full py-3.5 rounded-xl bg-gradient-to-r from-rose-500 to-rose-600 hover:from-rose-600 hover:to-rose-700 text-white font-semibold text-xs shadow-glow-sm transition flex items-center justify-center gap-2"
          >
            <Save className="w-4 h-4" /> Save Pricing Configuration
          </button>
        </form>
      </div>
    </DashboardLayout>
  );
}
