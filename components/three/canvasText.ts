"use client";
import { useCallback, useEffect, useMemo, useRef } from "react";
import * as THREE from "three";

/** Resolves the page's loaded web fonts (set by next/font) for use in a 2D canvas. */
export function fontStack(kind: "sans" | "serif"): string {
  if (typeof window === "undefined") return kind === "serif" ? "Arial, sans-serif" : "Arial, sans-serif";
  const v = getComputedStyle(document.documentElement)
    .getPropertyValue(kind === "serif" ? "--font-geist" : "--font-geist")
    .trim();
  return v ? `${v}, ${kind === "serif" ? "Arial, sans-serif" : "Arial, sans-serif"}` : kind === "serif" ? "Arial, sans-serif" : "Arial, sans-serif";
}

export function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/**
 * A CanvasTexture drawn with real text. Redraws once web fonts finish loading,
 * so the 3D labels use the same typefaces as the page, with no network fetch.
 */
export function useCanvasTexture(width: number, height: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  const drawRef = useRef(draw);
  drawRef.current = draw;

  const texture = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const t = new THREE.CanvasTexture(canvas);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  }, [width, height]);

  const redraw = useCallback(() => {
    const canvas = texture.image as HTMLCanvasElement;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, width, height);
    drawRef.current(ctx);
    texture.needsUpdate = true;
  }, [texture, width, height]);

  useEffect(() => {
    redraw();
    let alive = true;
    document.fonts?.ready.then(() => alive && redraw());
    return () => {
      alive = false;
    };
  }, [redraw]);

  useEffect(() => () => texture.dispose(), [texture]);

  return { texture, redraw };
}
