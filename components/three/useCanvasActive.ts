"use client";
import { useEffect, useRef, useState } from "react";

/**
 * Keeps 3D scenes cheap: render only while on screen, and render a still
 * frame when the user prefers reduced motion.
 */
export function useCanvasActive<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [visible, setVisible] = useState(false);
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(mq.matches);
    const onChange = () => setReduced(mq.matches);
    mq.addEventListener("change", onChange);
    const el = ref.current;
    let io: IntersectionObserver | undefined;
    if (el) {
      io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { rootMargin: "100px" });
      io.observe(el);
    }
    return () => {
      mq.removeEventListener("change", onChange);
      io?.disconnect();
    };
  }, []);

  const frameloop: "always" | "demand" | "never" = !visible ? "never" : reduced ? "demand" : "always";
  return { ref, visible, reduced, frameloop };
}
