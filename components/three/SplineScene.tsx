"use client";
import { useEffect, useRef } from "react";

/**
 * Optional Spline scene. Set NEXT_PUBLIC_SPLINE_SCENE to a published Spline
 * scene URL (https://prod.spline.design/.../scene.splinecode) to show it in the
 * hero instead of the built-in Three.js neural network.
 */
export const SPLINE_SCENE = process.env.NEXT_PUBLIC_SPLINE_SCENE;

export default function SplineScene() {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!SPLINE_SCENE || !canvas.current) return;
    let app: { dispose?: () => void } | undefined;
    let cancelled = false;
    import("@splinetool/runtime").then(({ Application }) => {
      if (cancelled || !canvas.current) return;
      const a = new Application(canvas.current);
      app = a;
      a.load(SPLINE_SCENE!).catch(() => undefined);
    });
    return () => {
      cancelled = true;
      app?.dispose?.();
    };
  }, []);
  if (!SPLINE_SCENE) return null;
  return <canvas ref={canvas} className="absolute inset-0 h-full w-full" aria-label="Interactive 3D scene" />;
}
