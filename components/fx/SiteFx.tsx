"use client";
import { usePathname } from "next/navigation";
import { CursorGlow } from "./CursorGlow";
import { SmoothScroll } from "./SmoothScroll";

const APP_PREFIXES = ["/client", "/freelancer", "/login", "/register", "/forgot-password", "/reset-password", "/invite"];

/** Cinematic scrolling and the cursor glow belong to the marketing pages, not to the work screens. */
export function SiteFx() {
  const path = usePathname() ?? "/";
  if (APP_PREFIXES.some((p) => path.startsWith(p))) return null;
  return (
    <>
      <SmoothScroll />
      <CursorGlow />
    </>
  );
}
