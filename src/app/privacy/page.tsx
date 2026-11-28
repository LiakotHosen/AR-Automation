import Link from "next/link";
import { Sparkles, ArrowLeft } from "lucide-react";

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-[#0d090c] text-neutral-100 p-8 max-w-4xl mx-auto selection:bg-rose-500 selection:text-white">
      <Link
        href="/"
        className="inline-flex items-center gap-2 text-xs text-rose-400 hover:underline mb-8"
      >
        <ArrowLeft className="w-4 h-4" /> Back to Home
      </Link>

      <div className="flex items-center gap-3 mb-6">
        <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-rose-600 to-amber-500 flex items-center justify-center">
          <Sparkles className="w-5 h-5 text-white" />
        </div>
        <h1 className="text-2xl font-bold text-white">Privacy Policy & Meta Data Use</h1>
      </div>

      <div className="space-y-6 text-xs text-neutral-300 leading-relaxed p-6 rounded-2xl bg-[#150f14] border border-white/5">
        <section>
          <h2 className="text-sm font-bold text-white mb-2">1. Information We Collect</h2>
          <p>
            AR Automation collects your account email, display name, and Meta Graph API access tokens solely to schedule posts, fetch follower insights, and automate video publishing on the Facebook Pages and YouTube channels you connect.
          </p>
        </section>

        <section>
          <h2 className="text-sm font-bold text-white mb-2">2. Token Security & Encryption</h2>
          <p>
            Your access tokens (EAAG...) and third-party API keys (ElevenLabs, YouTube) are encrypted at rest and never shared with any external third party. They are strictly used to communicate directly with official Facebook Graph API and Google Cloud API endpoints on your behalf.
          </p>
        </section>

        <section>
          <h2 className="text-sm font-bold text-white mb-2">3. Media Storage & Auto-Deletion</h2>
          <p>
            Video and photo assets uploaded to your Media Library are stored in your secure private bucket. Once a video is published to your Facebook Page, our automated clean-up worker removes the file to conserve your storage quota.
          </p>
        </section>

        <section>
          <h2 className="text-sm font-bold text-white mb-2">4. Contact & Support</h2>
          <p>
            If you have questions regarding data retention or wish to delete all connected tokens, contact our support team on WhatsApp or via our official support channels.
          </p>
        </section>
      </div>
    </div>
  );
}
