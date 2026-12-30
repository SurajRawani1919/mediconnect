import { useEffect, useRef, useState } from "react";

export function useReducedMotion() {
  const [on, set] = useState(() => matchMedia("(prefers-reduced-motion: reduce)").matches);
  useEffect(() => { const q = matchMedia("(prefers-reduced-motion: reduce)"), f = () => set(q.matches); q.addEventListener("change", f); return () => q.removeEventListener("change", f); }, []);
  return on;
}

/** Writes how far an element has travelled through the window to --p, 0 to 1. `pinned` measures a sticky section instead. */
export function useScrollProgress<T extends HTMLElement>(pinned = false, onStep?: (p: number) => void) {
  const ref = useRef<T>(null), step = useRef(onStep); step.current = onStep;
  useEffect(() => {
    const el = ref.current; if (!el) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { el.style.setProperty("--p", pinned ? "1" : "0.5"); step.current?.(1); return; }
    let frame = 0;
    const read = () => { frame = 0; const r = el.getBoundingClientRect(), h = innerHeight; if (r.bottom < -h || r.top > h * 2) return; const p = pinned ? -r.top / Math.max(1, r.height - h) : (h - r.top) / (h + r.height), q = Math.min(1, Math.max(0, p)); el.style.setProperty("--p", q.toFixed(4)); step.current?.(q); };
    const ask = () => { frame ||= requestAnimationFrame(read); };
    read(); addEventListener("scroll", ask, { passive: true }); addEventListener("resize", ask);
    return () => { cancelAnimationFrame(frame); removeEventListener("scroll", ask); removeEventListener("resize", ask); };
  }, [pinned]);
  return ref;
}
