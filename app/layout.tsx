import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Geist, Geist_Mono } from "next/font/google";
import { SiteFx } from "@/components/fx/SiteFx";
import { Analytics } from "@/components/fx/Analytics";
import "./globals.css";

const geist = Geist({ subsets: ["latin"], variable: "--font-geist", display: "swap" });
const geistMono = Geist_Mono({ subsets: ["latin"], variable: "--font-geist-mono", display: "swap" });
const bricolage = Bricolage_Grotesque({ subsets: ["latin"], variable: "--font-bricolage", display: "swap" });

export const metadata: Metadata = {
  title: "BriefReady AI by IDEONIX | From vague request to verified brief",
  description:
    "BriefReady turns an informal client request into a clear brief. Freelancers get confirmed requirements, vague wording and missing decisions with the client's exact words quoted. Clients review, answer questions and approve in their own portal.",
  icons: { icon: "/icon.svg" },
};

export const viewport: Viewport = {
  themeColor: "#f7f2e8",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${geist.variable} ${geistMono.variable} ${bricolage.variable}`}>
      <body className="portal min-h-dvh">
        <SiteFx />
        <Analytics />
        {children}
      </body>
    </html>
  );
}
