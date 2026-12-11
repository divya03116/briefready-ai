"use client";
import { useEffect } from "react";

// Firebase web settings are public identifiers, not secrets. Without them this does nothing.
const config = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_SENDER_ID,
};

/** Page-view counts only. Client requests and briefs are never sent. */
export function Analytics() {
  useEffect(() => {
    if (!config.apiKey || !config.appId) return;
    void (async () => {
      const [{ getApps, initializeApp }, { initializeAnalytics, isSupported }] = await Promise.all([
        import("firebase/app"),
        import("firebase/analytics"),
      ]);
      if (getApps().length || !(await isSupported())) return;
      initializeAnalytics(initializeApp(config), {
        config: { allow_google_signals: false, allow_ad_personalization_signals: false },
      });
    })().catch(() => {});
  }, []);
  return null;
}
