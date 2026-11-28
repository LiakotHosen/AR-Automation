import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "AR Automation | Facebook Reels & Video Scheduling Software",
  description: "AR Automation schedules Facebook Reels & Videos, YouTube uploads, auto-downloads, and edits videos with a professional multi-track browser AI video editor.",
  icons: {
    icon: "/favicon.ico",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="antialiased min-h-screen bg-[#0d090c] text-neutral-100 selection:bg-rose-500 selection:text-white">
        {children}
      </body>
    </html>
  );
}
