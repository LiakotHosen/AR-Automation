"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Sparkles,
  Users,
  CalendarClock,
  Send,
  Trash2,
  CloudDownload,
  ChevronDown,
  MessageCircle,
  Check,
} from "lucide-react";
import { FacebookIcon } from "@/components/icons/SocialIcons";
import { getPlatformConfig, savePlatformConfig } from "@/lib/config";

export default function LandingPage() {
  const [config, setConfig] = useState(getPlatformConfig());
  const [reelsPerDay, setReelsPerDay] = useState(5);
  const [numPages, setNumPages] = useState(5);
  const [openFaq, setOpenFaq] = useState<number | null>(null);

  useEffect(() => {
    const update = () => setConfig(getPlatformConfig());
    window.addEventListener("platform_config_updated", update);
    void fetch("/api/public/config")
      .then((r) => r.json())
      .then((data) => {
        if (data?.configured && data?.config) {
          savePlatformConfig(data.config);
        }
      })
      .catch(() => undefined);
    return () => window.removeEventListener("platform_config_updated", update);
  }, []);

  const totalMonthlyVideos = reelsPerDay * numPages * 30;

  const getRecommendedPlan = () => {
    if (totalMonthlyVideos <= config.plans.basic.tokens) return config.plans.basic;
    if (totalMonthlyVideos <= config.plans.pro.tokens) return config.plans.pro;
    return config.plans.ultra;
  };

  const recommended = getRecommendedPlan();

  const faqs = [
    {
      q: "Will my Facebook page get banned?",
      a: `No. ${config.brandName} uses Meta's official Graph API and standard permissions (pages_manage_posts). We post through legitimate Graph endpoints with configurable time intervals so your account remains 100% secure.`,
    },
    {
      q: "Do I need to keep my PC on?",
      a: `No! ${config.brandName} runs 100% in the cloud. Once you queue your videos or set up ADU (Auto Download & Upload), you can close your browser or turn off your PC and our cloud workers will publish your content on schedule.`,
    },
    {
      q: "Is it expensive?",
      a: `Not at all. You start with 20 free tokens upon signup. Paid plans start at just $${config.plans.basic.price} for ${config.plans.basic.tokens} video uploads (${config.plans.basic.pricePerVideo} per video), and purchased tokens never expire.`,
    },
    {
      q: "Is it hard to set up?",
      a: "It takes under 2 minutes. Simply sign up, connect your Facebook account using your access token or browser login, select your pages, and start scheduling immediately.",
    },
  ];

  return (
    <div className="min-h-screen bg-[#0d090c] text-neutral-100 flex flex-col selection:bg-rose-500 selection:text-white">
      {/* Top Navbar */}
      <nav className="h-20 border-b border-white/5 px-6 max-w-7xl mx-auto w-full flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-rose-600 to-amber-500 flex items-center justify-center shadow-glow-sm">
            <Sparkles className="w-5 h-5 text-white" />
          </div>
          <span className="font-bold text-lg tracking-wide text-white">{config.brandName}</span>
        </div>

        <div className="hidden md:flex items-center gap-8 text-xs font-medium text-neutral-300">
          <a href="#features" className="hover:text-rose-400 transition">Features</a>
          <a href="#calculator" className="hover:text-rose-400 transition">Calculator</a>
          <a href="#pricing" className="hover:text-rose-400 transition">Pricing</a>
          <a href="#faq" className="hover:text-rose-400 transition">FAQ</a>
          <Link href="/login" className="hover:text-rose-400 transition">Login</Link>
        </div>

        <Link
          href="/app"
          className="px-5 py-2 rounded-xl bg-gradient-to-r from-rose-500 to-rose-600 hover:from-rose-600 hover:to-rose-700 text-white font-medium text-xs shadow-glow-sm transition"
        >
          Dashboard
        </Link>
      </nav>

      {/* Hero Section */}
      <header className="py-20 px-6 max-w-5xl mx-auto text-center flex flex-col items-center">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs font-medium mb-8">
          <span className="w-2 h-2 rounded-full bg-rose-500 animate-ping"></span>
          Automate your Facebook pages 100% in the cloud
        </div>

        <h1 className="text-4xl md:text-6xl font-extrabold tracking-tight leading-tight md:leading-tight mb-6">
          Post reels on autopilot across{" "}
          <span className="bg-gradient-to-r from-rose-400 via-rose-500 to-amber-400 bg-clip-text text-transparent">
            every Facebook page
          </span>{" "}
          you run
        </h1>

        <p className="text-base md:text-lg text-neutral-400 max-w-2xl mb-10">
          {config.brandName} schedules, auto-downloads and uploads, and cleans up your pages — while you sleep.
        </p>

        <div className="flex flex-wrap items-center justify-center gap-4 mb-16">
          <Link
            href="/signup"
            className="px-8 py-3.5 rounded-xl bg-gradient-to-r from-rose-500 via-rose-600 to-amber-500 hover:opacity-95 text-white font-semibold text-sm shadow-glow transition transform hover:-translate-y-0.5"
          >
            Start free — 20 tokens
          </Link>
          <a
            href={`https://wa.me/${config.supportWhatsApp}?text=Hi%2C%20I%20want%20to%20know%20more%20about%20${encodeURIComponent(config.brandName)}.`}
            target="_blank"
            rel="noreferrer"
            className="px-7 py-3.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-neutral-200 font-semibold text-sm transition flex items-center gap-2"
          >
            <MessageCircle className="w-4 h-4 text-emerald-400" />
            Talk to Support
          </a>
        </div>

        {/* Live Stats Snapshot */}
        <div className="w-full grid grid-cols-2 md:grid-cols-4 gap-4 p-6 rounded-2xl bg-[#140e13]/80 border border-white/5 backdrop-blur-md">
          <div className="text-center">
            <p className="text-2xl md:text-3xl font-extrabold text-white mb-1">12.4K+</p>
            <p className="text-xs text-neutral-400">Reels posted today</p>
          </div>
          <div className="text-center">
            <p className="text-2xl md:text-3xl font-extrabold text-white mb-1">3,200+</p>
            <p className="text-xs text-neutral-400">Pages connected</p>
          </div>
          <div className="text-center">
            <p className="text-2xl md:text-3xl font-extrabold text-white mb-1">99.9%</p>
            <p className="text-xs text-neutral-400">Cloud uptime</p>
          </div>
          <div className="text-center">
            <p className="text-2xl md:text-3xl font-extrabold text-rose-400 mb-1">${config.plans.basic.price}</p>
            <p className="text-xs text-neutral-400">for {config.plans.basic.tokens} videos</p>
          </div>
        </div>
      </header>

      {/* 6 Core Features Grid */}
      <section id="features" className="py-20 px-6 max-w-6xl mx-auto w-full">
        <div className="text-center max-w-xl mx-auto mb-16">
          <h2 className="text-2xl md:text-3xl font-bold mb-3">Facebook automation for every page you run</h2>
          <p className="text-neutral-400 text-xs md:text-sm">
            Facebook auto posting, Reels scheduling, in-browser video editing, and bulk video uploads in one cloud dashboard.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="p-6 rounded-2xl bg-[#150f14] border border-white/5 hover:border-rose-500/30 transition group">
            <Users className="w-8 h-8 text-rose-500 mb-4 group-hover:scale-110 transition transform" />
            <h3 className="text-base font-bold text-white mb-2">Connect Unlimited Accounts & Pages</h3>
            <p className="text-xs text-neutral-400 leading-relaxed">
              Link as many Facebook profiles and pages as you manage — no per-page fees or hidden limits.
            </p>
          </div>

          <div className="p-6 rounded-2xl bg-[#150f14] border border-white/5 hover:border-rose-500/30 transition group">
            <CalendarClock className="w-8 h-8 text-rose-500 mb-4 group-hover:scale-110 transition transform" />
            <h3 className="text-base font-bold text-white mb-2">In-App Queue Scheduler</h3>
            <p className="text-xs text-neutral-400 leading-relaxed">
              Line up reels, photos, and posts with dates, times, and captions per page with automatic timezone conversion.
            </p>
          </div>

          <div className="p-6 rounded-2xl bg-[#150f14] border border-white/5 hover:border-rose-500/30 transition group">
            <Send className="w-8 h-8 text-rose-500 mb-4 group-hover:scale-110 transition transform" />
            <h3 className="text-base font-bold text-white mb-2">Direct Facebook Scheduling</h3>
            <p className="text-xs text-neutral-400 leading-relaxed">
              Push scheduled posts straight into Facebook’s native scheduler via the official Meta Graph API.
            </p>
          </div>

          <div className="p-6 rounded-2xl bg-[#150f14] border border-white/5 hover:border-rose-500/30 transition group">
            <Trash2 className="w-8 h-8 text-rose-500 mb-4 group-hover:scale-110 transition transform" />
            <h3 className="text-base font-bold text-white mb-2">Bulk Delete Posts</h3>
            <p className="text-xs text-neutral-400 leading-relaxed">
              Filter by date or keyword and wipe hundreds of old or outdated posts in a few clicks.
            </p>
          </div>

          <div className="p-6 rounded-2xl bg-[#150f14] border border-white/5 hover:border-rose-500/30 transition group">
            <CloudDownload className="w-8 h-8 text-rose-500 mb-4 group-hover:scale-110 transition transform" />
            <h3 className="text-base font-bold text-white mb-2">Auto Download & Upload (ADU)</h3>
            <p className="text-xs text-neutral-400 leading-relaxed">
              Follow creators on TikTok, Instagram, YouTube, or Facebook and auto-post to your pages with optional watermarks.
            </p>
          </div>

          <div className="p-6 rounded-2xl bg-[#150f14] border border-white/5 hover:border-rose-500/30 transition group">
            <Sparkles className="w-8 h-8 text-rose-500 mb-4 group-hover:scale-110 transition transform" />
            <h3 className="text-base font-bold text-white mb-2">AI Clipper &amp; VoiceFX</h3>
            <p className="text-xs text-neutral-400 leading-relaxed">
              Google Gemini detects viral stories from links or uploads — with Hormozi yellow captions, 9:16 Blur BG, and live voice changer.
            </p>
          </div>
        </div>
      </section>

      {/* Interactive Token & Plan Calculator */}
      <section id="calculator" className="py-20 px-6 max-w-4xl mx-auto w-full">
        <div className="text-center mb-12">
          <h2 className="text-2xl md:text-3xl font-bold mb-3">Which plan do I need?</h2>
          <p className="text-neutral-400 text-xs md:text-sm">
            Adjust the sliders below to calculate your estimated monthly video volume.
          </p>
        </div>

        <div className="p-8 rounded-2xl bg-[#160f15] border border-white/5 grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
          <div className="space-y-6">
            <div>
              <div className="flex justify-between text-xs font-semibold mb-2">
                <span className="text-neutral-300">Reels per day (per page)</span>
                <span className="text-rose-400 font-bold">{reelsPerDay}</span>
              </div>
              <input
                type="range"
                min="1"
                max="20"
                value={reelsPerDay}
                onChange={(e) => setReelsPerDay(Number(e.target.value))}
                className="w-full accent-rose-500 cursor-pointer"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs font-semibold mb-2">
                <span className="text-neutral-300">Number of pages</span>
                <span className="text-rose-400 font-bold">{numPages}</span>
              </div>
              <input
                type="range"
                min="1"
                max="20"
                value={numPages}
                onChange={(e) => setNumPages(Number(e.target.value))}
                className="w-full accent-rose-500 cursor-pointer"
              />
            </div>
          </div>

          <div className="p-6 rounded-xl bg-black/40 border border-white/5 text-center flex flex-col justify-center items-center">
            <span className="text-xs text-neutral-400 uppercase font-semibold tracking-wider mb-1">
              Estimated Volume
            </span>
            <p className="text-sm font-semibold text-neutral-300 mb-2">
              {totalMonthlyVideos.toLocaleString()} videos / month
            </p>
            <div className="my-2">
              <span className="text-3xl md:text-4xl font-extrabold text-white">
                {recommended.name} • <span className="text-rose-400">${recommended.price}</span>
              </span>
            </div>
            <p className="text-xs text-neutral-400 mt-1">1 token = 1 video upload</p>
            <Link
              href="/signup"
              className="mt-4 px-6 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-medium text-xs shadow-glow-sm transition"
            >
              Get Started with {recommended.name}
            </Link>
          </div>
        </div>
      </section>

      {/* Pricing Cards */}
      <section id="pricing" className="py-20 px-6 max-w-6xl mx-auto w-full">
        <div className="text-center max-w-xl mx-auto mb-16">
          <h2 className="text-2xl md:text-3xl font-bold mb-3">Simple, transparent plans</h2>
          <p className="text-neutral-400 text-xs md:text-sm">
            1 token = 1 video upload on any feature. Tokens never expire.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Basic */}
          <div className="p-7 rounded-2xl bg-[#150f14] border border-white/5 flex flex-col justify-between hover:border-white/10 transition">
            <div>
              <p className="text-sm font-semibold text-neutral-400 mb-1">{config.plans.basic.name}</p>
              <div className="flex items-baseline gap-2 mb-2">
                <span className="text-4xl font-extrabold text-white">${config.plans.basic.price}</span>
              </div>
              <p className="text-xs text-rose-400 font-semibold mb-6">
                {config.plans.basic.tokens} video uploads (~{config.plans.basic.pricePerVideo}/video)
              </p>
              <ul className="space-y-3 text-xs text-neutral-300 mb-8">
                <li className="flex items-center gap-2.5">
                  <Check className="w-4 h-4 text-emerald-400" /> {config.plans.basic.tokens} tokens
                </li>
                <li className="flex items-center gap-2.5">
                  <Check className="w-4 h-4 text-emerald-400" /> Unlimited pages & accounts
                </li>
                <li className="flex items-center gap-2.5">
                  <Check className="w-4 h-4 text-emerald-400" /> Queue, ADU & bulk delete
                </li>
                <li className="flex items-center gap-2.5">
                  <Check className="w-4 h-4 text-emerald-400" /> Built-in Video Editor access
                </li>
                <li className="flex items-center gap-2.5">
                  <Check className="w-4 h-4 text-emerald-400" /> Tokens never expire
                </li>
              </ul>
            </div>
            <a
              href={`https://wa.me/${config.supportWhatsApp}?text=Hi%2C%20I%20want%20to%20buy%20the%20Basic%20Plan%20%28%24${config.plans.basic.price}%29.`}
              target="_blank"
              rel="noreferrer"
              className="w-full py-2.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] text-white font-medium text-xs text-center border border-white/10 transition block"
            >
              Get Basic
            </a>
          </div>

          {/* Pro */}
          <div className="p-7 rounded-2xl bg-[#1a1118] border-2 border-rose-500/50 flex flex-col justify-between shadow-glow relative">
            <span className="absolute -top-3 left-1/2 -translate-x-1/2 px-3 py-0.5 rounded-full bg-gradient-to-r from-rose-500 to-amber-500 text-white text-[10px] font-bold uppercase tracking-wider">
              Most Popular
            </span>
            <div>
              <p className="text-sm font-semibold text-rose-300 mb-1">{config.plans.pro.name}</p>
              <div className="flex items-baseline gap-2 mb-2">
                <span className="text-4xl font-extrabold text-white">${config.plans.pro.price}</span>
              </div>
              <p className="text-xs text-rose-400 font-semibold mb-6">
                {config.plans.pro.tokens} video uploads (~{config.plans.pro.pricePerVideo}/video)
              </p>
              <ul className="space-y-3 text-xs text-neutral-300 mb-8">
                <li className="flex items-center gap-2.5">
                  <Check className="w-4 h-4 text-emerald-400" /> {config.plans.pro.tokens} tokens
                </li>
                <li className="flex items-center gap-2.5">
                  <Check className="w-4 h-4 text-emerald-400" /> Unlimited pages & accounts
                </li>
                <li className="flex items-center gap-2.5">
                  <Check className="w-4 h-4 text-emerald-400" /> Queue, ADU & bulk delete
                </li>
                <li className="flex items-center gap-2.5">
                  <Check className="w-4 h-4 text-emerald-400" /> Multi-track video editor & face blur
                </li>
                <li className="flex items-center gap-2.5">
                  <Check className="w-4 h-4 text-emerald-400" /> Tokens never expire
                </li>
              </ul>
            </div>
            <a
              href={`https://wa.me/${config.supportWhatsApp}?text=Hi%2C%20I%20want%20to%20buy%20the%20Pro%20Plan%20%28%24${config.plans.pro.price}%29.`}
              target="_blank"
              rel="noreferrer"
              className="w-full py-2.5 rounded-xl bg-gradient-to-r from-rose-500 to-rose-600 hover:from-rose-600 hover:to-rose-700 text-white font-semibold text-xs text-center shadow-sm transition block"
            >
              Get Pro
            </a>
          </div>

          {/* Ultra Pro */}
          <div className="p-7 rounded-2xl bg-[#150f14] border border-white/5 flex flex-col justify-between hover:border-white/10 transition">
            <div>
              <p className="text-sm font-semibold text-neutral-400 mb-1">{config.plans.ultra.name}</p>
              <div className="flex items-baseline gap-2 mb-2">
                <span className="text-4xl font-extrabold text-white">${config.plans.ultra.price}</span>
              </div>
              <p className="text-xs text-rose-400 font-semibold mb-6">
                {config.plans.ultra.tokens} video uploads (~{config.plans.ultra.pricePerVideo}/video)
              </p>
              <ul className="space-y-3 text-xs text-neutral-300 mb-8">
                <li className="flex items-center gap-2.5">
                  <Check className="w-4 h-4 text-emerald-400" /> {config.plans.ultra.tokens} tokens
                </li>
                <li className="flex items-center gap-2.5">
                  <Check className="w-4 h-4 text-emerald-400" /> Unlimited pages & accounts
                </li>
                <li className="flex items-center gap-2.5">
                  <Check className="w-4 h-4 text-emerald-400" /> Queue, ADU & bulk delete
                </li>
                <li className="flex items-center gap-2.5">
                  <Check className="w-4 h-4 text-emerald-400" /> YouTube Scheduler & channel finder
                </li>
                <li className="flex items-center gap-2.5">
                  <Check className="w-4 h-4 text-emerald-400" /> Tokens never expire
                </li>
              </ul>
            </div>
            <a
              href={`https://wa.me/${config.supportWhatsApp}?text=Hi%2C%20I%20want%20to%20buy%20the%20Ultra%20Pro%20Plan%20%28%24${config.plans.ultra.price}%29.`}
              target="_blank"
              rel="noreferrer"
              className="w-full py-2.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] text-white font-medium text-xs text-center border border-white/10 transition block"
            >
              Get Ultra Pro
            </a>
          </div>
        </div>
      </section>

      {/* FAQ / Objections Accordion */}
      <section id="faq" className="py-20 px-6 max-w-3xl mx-auto w-full">
        <div className="text-center mb-12">
          <h2 className="text-2xl md:text-3xl font-bold mb-3">Objections & reality</h2>
          <p className="text-neutral-400 text-xs md:text-sm">The common concerns — answered honestly.</p>
        </div>

        <div className="space-y-3">
          {faqs.map((faq, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div key={idx} className="rounded-xl bg-[#150f14] border border-white/5 overflow-hidden">
                <button
                  onClick={() => setOpenFaq(isOpen ? null : idx)}
                  className="w-full p-4 flex items-center justify-between text-left text-sm font-semibold text-neutral-200 hover:text-white transition"
                >
                  <span>{faq.q}</span>
                  <ChevronDown className={`w-4 h-4 text-neutral-400 transition-transform ${isOpen ? "rotate-180" : ""}`} />
                </button>
                {isOpen && (
                  <div className="p-4 pt-0 text-xs text-neutral-400 leading-relaxed border-t border-white/5">
                    {faq.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Footer */}
      <footer className="mt-auto border-t border-white/5 py-10 px-6 bg-[#0e090c]">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-rose-600 to-amber-500 flex items-center justify-center">
              <Sparkles className="w-4 h-4 text-white" />
            </div>
            <div>
              <p className="text-xs font-bold text-white">{config.brandName}</p>
              <p className="text-[10px] text-neutral-400">© 2026 {config.brandName}. All rights reserved.</p>
            </div>
          </div>

          <div className="flex items-center gap-6 text-xs text-neutral-400">
            <Link href="/login" className="hover:text-rose-400 transition">Sign in</Link>
            <Link href="/privacy" className="hover:text-rose-400 transition">Privacy Policy</Link>
            <a
              href={`https://wa.me/${config.supportWhatsApp}`}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-1.5 hover:text-emerald-400 transition"
            >
              <MessageCircle className="w-3.5 h-3.5" /> WhatsApp Support
            </a>
            <a
              href={config.supportFacebookUrl}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-1.5 hover:text-[#1877f2] transition"
            >
              <FacebookIcon className="w-3.5 h-3.5" /> Facebook
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
