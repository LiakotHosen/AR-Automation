"use client";

import { useEffect, useState } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { getAppState, addTokens } from "@/lib/store";
import { getPlatformConfig } from "@/lib/config";
import {
  Wallet,
  Coins,
  Check,
  MessageCircle,
  History,
  Sparkles,
} from "lucide-react";

export default function WalletPage() {
  const [state, setState] = useState(getAppState());
  const [config, setConfig] = useState(getPlatformConfig());

  useEffect(() => {
    const update = () => {
      setState(getAppState());
      setConfig(getPlatformConfig());
    };
    update();
    window.addEventListener("app_state_updated", update);
    window.addEventListener("platform_config_updated", update);
    return () => {
      window.removeEventListener("app_state_updated", update);
      window.removeEventListener("platform_config_updated", update);
    };
  }, []);

  const profile = state.profile;

  const handleSimulateTopup = (amount: number, planName: string) => {
    addTokens(amount, `Manual purchase: ${planName}`);
    alert(`Successfully added ${amount} tokens to your wallet!`);
  };

  return (
    <DashboardLayout>
      <div className="space-y-8 max-w-5xl">
        {/* Title */}
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            Tokens & Wallet
          </h1>
          <p className="text-xs text-neutral-400 mt-1">
            1 token = 1 video upload. Pick a plan and pay via WhatsApp.
          </p>
        </div>

        {/* Hero Balance Banner */}
        <div className="p-8 rounded-2xl bg-gradient-to-r from-rose-600 via-rose-500 to-amber-500 text-white shadow-glow relative overflow-hidden">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-2xl bg-black/20 backdrop-blur-md flex items-center justify-center">
              <Coins className="w-10 h-10 text-white" />
            </div>
            <div>
              <p className="text-5xl font-black">{profile.token_balance}</p>
              <p className="text-xs text-rose-100 font-semibold tracking-wide uppercase mt-1">
                tokens left = {profile.token_balance} video uploads
              </p>
            </div>
          </div>
        </div>

        {/* 3 Pricing Plans */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Basic */}
          <div className="p-6 rounded-2xl bg-[#150f14] border border-white/5 flex flex-col justify-between">
            <div>
              <p className="text-xs font-semibold text-neutral-400 mb-1">{config.plans.basic.name}</p>
              <p className="text-3xl font-extrabold text-white mb-1">${config.plans.basic.price}</p>
              <p className="text-xs text-rose-400 font-semibold mb-6">
                {config.plans.basic.tokens} tokens • {config.plans.basic.tokens} videos
              </p>

              <ul className="space-y-3 text-xs text-neutral-300 mb-8">
                <li className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-400" /> Unlimited pages
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-400" /> All features included
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-400" /> Tokens never expire
                </li>
              </ul>
            </div>

            <div className="space-y-2">
              <a
                href={`https://wa.me/${config.supportWhatsApp}?text=Hi%2C%20I%20want%20to%20buy%20the%20Basic%20Plan%20%28%24${config.plans.basic.price}%29.`}
                target="_blank"
                rel="noreferrer"
                className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs text-center flex items-center justify-center gap-2 transition"
              >
                <MessageCircle className="w-4 h-4" />
                Buy on WhatsApp
              </a>
              <button
                onClick={() => handleSimulateTopup(config.plans.basic.tokens, config.plans.basic.name)}
                className="w-full py-1.5 text-[10px] text-neutral-400 hover:text-white transition"
              >
                Simulate Instant Test Credit
              </button>
            </div>
          </div>

          {/* Pro */}
          <div className="p-6 rounded-2xl bg-[#1a1118] border-2 border-rose-500/50 flex flex-col justify-between shadow-glow relative">
            <span className="absolute -top-3 left-1/2 -translate-x-1/2 px-3 py-0.5 rounded-full bg-gradient-to-r from-rose-500 to-amber-500 text-white text-[10px] font-bold uppercase tracking-wider">
              Popular
            </span>
            <div>
              <p className="text-xs font-semibold text-rose-300 mb-1">{config.plans.pro.name}</p>
              <p className="text-3xl font-extrabold text-white mb-1">${config.plans.pro.price}</p>
              <p className="text-xs text-rose-400 font-semibold mb-6">
                {config.plans.pro.tokens} tokens • {config.plans.pro.tokens} videos
              </p>

              <ul className="space-y-3 text-xs text-neutral-300 mb-8">
                <li className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-400" /> Unlimited pages
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-400" /> All features included
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-400" /> Tokens never expire
                </li>
              </ul>
            </div>

            <div className="space-y-2">
              <a
                href={`https://wa.me/${config.supportWhatsApp}?text=Hi%2C%20I%20want%20to%20buy%20the%20Pro%20Plan%20%28%24${config.plans.pro.price}%29.`}
                target="_blank"
                rel="noreferrer"
                className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs text-center flex items-center justify-center gap-2 transition"
              >
                <MessageCircle className="w-4 h-4" />
                Buy on WhatsApp
              </a>
              <button
                onClick={() => handleSimulateTopup(config.plans.pro.tokens, config.plans.pro.name)}
                className="w-full py-1.5 text-[10px] text-neutral-400 hover:text-white transition"
              >
                Simulate Instant Test Credit
              </button>
            </div>
          </div>

          {/* Ultra Pro */}
          <div className="p-6 rounded-2xl bg-[#150f14] border border-white/5 flex flex-col justify-between">
            <div>
              <p className="text-xs font-semibold text-neutral-400 mb-1">{config.plans.ultra.name}</p>
              <p className="text-3xl font-extrabold text-white mb-1">${config.plans.ultra.price}</p>
              <p className="text-xs text-rose-400 font-semibold mb-6">
                {config.plans.ultra.tokens} tokens • {config.plans.ultra.tokens} videos
              </p>

              <ul className="space-y-3 text-xs text-neutral-300 mb-8">
                <li className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-400" /> Unlimited pages
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-400" /> All features included
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-400" /> Tokens never expire
                </li>
              </ul>
            </div>

            <div className="space-y-2">
              <a
                href={`https://wa.me/${config.supportWhatsApp}?text=Hi%2C%20I%20want%20to%20buy%20the%20Ultra%20Pro%20Plan%20%28%24${config.plans.ultra.price}%29.`}
                target="_blank"
                rel="noreferrer"
                className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs text-center flex items-center justify-center gap-2 transition"
              >
                <MessageCircle className="w-4 h-4" />
                Buy on WhatsApp
              </a>
              <button
                onClick={() => handleSimulateTopup(config.plans.ultra.tokens, config.plans.ultra.name)}
                className="w-full py-1.5 text-[10px] text-neutral-400 hover:text-white transition"
              >
                Simulate Instant Test Credit
              </button>
            </div>
          </div>
        </div>

        <p className="text-[11px] text-neutral-400 text-center">
          Support ({config.supportWhatsAppDisplay}) credits your tokens right after payment.
        </p>

        {/* Token History */}
        <div className="p-6 rounded-2xl bg-[#150f14] border border-white/5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <History className="w-4 h-4 text-rose-400" /> Token History
            </h2>
          </div>

          <div className="space-y-2">
            {state.tokenHistory.map((h) => (
              <div
                key={h.id}
                className="p-3.5 rounded-xl bg-black/40 border border-white/5 flex items-center justify-between text-xs"
              >
                <div>
                  <p className="font-semibold text-white">{h.description}</p>
                  <p className="text-[10px] text-neutral-500">{h.date}</p>
                </div>
                <span
                  className={`font-mono font-bold text-sm ${
                    h.amount > 0 ? "text-emerald-400" : "text-rose-400"
                  }`}
                >
                  {h.amount > 0 ? `+${h.amount}` : h.amount}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
