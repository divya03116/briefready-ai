"use client";
import { useEffect } from "react";

// Firebase web settings are public identifiers, not secrets. Without them this does nothing.
// It also stays off unless NEXT_PUBLIC_ANALYTICS=on, so a Firebase project that has not had Google Analytics
// switched on yet cannot print errors in the visitor's console.
const config = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_SENDER_ID,
};

/** Page-view counts only. Client requests and briefs are never sent. */
export function Analytics() {
  useEffect(() => {
    if (process.env.NEXT_PUBLIC_ANALYTICS !== "on" || !config.apiKey || !config.appId) return;
    // The analytics SDK fetches its settings in the background. If Google Analytics isn't switched on for the
    // Firebase project yet, that fetch is rejected; it must never surface as an error on the page.
    const quiet = (e: PromiseRejectionEvent) => {
      const code = String((e.reason as { code?: string } | undefined)?.code ?? "");
      if (code.startsWith("analytics/") || code.startsWith("installations/")) e.preventDefault();
    };
    window.addEventListener("unhandledrejection", quiet);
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
    return () => window.removeEventListener("unhandledrejection", quiet);
  }, []);
  return null;
}
