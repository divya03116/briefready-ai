import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { SmoothScroll } from "@/components/fx/SmoothScroll";
import { CursorGlow } from "@/components/fx/CursorGlow";
import { Analytics } from "@/components/fx/Analytics";
import "./globals.css";

const geist = Geist({ subsets: ["latin"], variable: "--font-geist", display: "swap" });
const geistMono = Geist_Mono({ subsets: ["latin"], variable: "--font-geist-mono", display: "swap" });

export const metadata: Metadata = {
  title: "BriefReady AI by IDEONIX | From vague request to verified brief",
  description:
    "BriefReady AI reads an informal client request, separates confirmed requirements from vague wording and missing decisions, quotes the client's exact words for every point, and prepares an editable brief with ranked questions. By Team IDEONIX.",
  icons: { icon: "/icon.svg" },
};

export const viewport: Viewport = {
  themeColor: "#030307",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${geist.variable} ${geistMono.variable}`}>
      <body className="min-h-dvh">
        <SmoothScroll />
        <CursorGlow />
        <Analytics />
        {children}
      </body>
    </html>
  );
}
