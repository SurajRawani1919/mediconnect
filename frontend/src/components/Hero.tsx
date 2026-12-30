import { ChevronLeft, ChevronRight, MoveHorizontal, Pause, Play } from "lucide-react";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import { Link } from "react-router";
import { useApi } from "../lib/api";
import { count } from "../lib/format";
import { useReducedMotion } from "../lib/motion";
import { pictureOf } from "../lib/packs";
import type { Pharmacy, PublicMedicine } from "../lib/types";
import { WORLDS } from "../lib/worlds";
import type { Stage } from "../three/stage";

const N = WORLDS.length, HOLD = 5500;

/** Six medicines on a turning tray. Swipe, use the arrows, or let it run. */
export function Hero({ still, setStill, onFind }: { still: boolean; setStill: (v: boolean) => void; onFind: (medicine: string) => void }) {
  const [at, setAt] = useState(0), [from, setFrom] = useState(0), [state, setState] = useState<"loading" | "live" | "flat">("loading"), [held, setHeld] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null), stage = useRef<Stage | null>(null), drag = useRef<{ x: number; id: number } | null>(null), reduced = useReducedMotion();
  const medicines = useApi<PublicMedicine[]>("/public/medicines"), pharmacies = useApi<Pharmacy[]>("/public/pharmacies"), w = WORLDS[at]!;
  const go = (to: number, turn = true) => { const next = (to + N) % N; if (next === at) return; setFrom(at); setAt(next); if (turn) stage.current?.go(next); };

  useEffect(() => {
    let gone = false;
    (async () => {
      try {
        const [{ Stage }] = await Promise.all([import("../three/stage"), ...[500, 700, 800].map((x) => document.fonts.load(`${x} 40px "Schibsted Grotesk Variable"`))]);
        if (gone || !canvas.current) return;
        stage.current = new Stage(canvas.current, WORLDS.map((x) => x.pack), reduced); setState("live");
      } catch { if (!gone) setState("flat"); } // no WebGL: the rendered pictures stand in
    })();
    return () => { gone = true; stage.current?.dispose(); stage.current = null; };
  }, [reduced]);
  useEffect(() => { if (stage.current) { stage.current.still = still; stage.current.wake(); } }, [still, state]);
  useEffect(() => { if (still || held || reduced) return; const t = setTimeout(() => { if (scrollY < innerHeight * 0.6 && !document.hidden) go(at + 1); }, HOLD); return () => clearTimeout(t); });

  const down = (e: PointerEvent<HTMLElement>) => { if ((e.target as HTMLElement).closest("a,button")) return; drag.current = { x: e.clientX, id: e.pointerId }; stage.current?.grab(); e.currentTarget.setPointerCapture(e.pointerId); };
  const move = (e: PointerEvent<HTMLElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    if (drag.current) stage.current?.drag(((drag.current.x - e.clientX) / r.width) * 2.4);
    else if (e.pointerType === "mouse" && !reduced && !still) stage.current?.look(((e.clientX - r.left) / r.width) * 2 - 1, ((e.clientY - r.top) / r.height) * 2 - 1);
  };
  const up = (e: PointerEvent<HTMLElement>) => { const d = drag.current; if (!d) return; drag.current = null; if (stage.current) go(stage.current.drop(), false); else if (Math.abs(e.clientX - d.x) > 50) go(at + (e.clientX < d.x ? 1 : -1)); };

  const live = medicines.data?.find((m) => m.id === w.id), stock = (pharmacies.data ?? []).map((p) => ({ p, a: live?.availability.find((a) => a.pharmacy_id === p.id) }));
  const hold = { onMouseEnter: () => setHeld(true), onMouseLeave: () => setHeld(false) };
  const round = "grid size-11 place-items-center rounded-full border border-white/50 hover:bg-white hover:text-ink";

  return (
    <section aria-roledescription="carousel" aria-label="Featured medicines" className={`hero world-${at + 1} on-world`} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
      onFocus={(e) => setHeld(e.target.matches(":focus-visible"))} onBlur={() => setHeld(false)}
      onKeyDown={(e) => { if (e.key === "ArrowRight") go(at + 1); if (e.key === "ArrowLeft") go(at - 1); }}>
      <div aria-hidden className={`hero-ground world-${from + 1}`} />
      <div aria-hidden key={`g${at}`} className={`hero-ground hero-wipe world-${at + 1}`} />
      <svg aria-hidden className="hero-rings" viewBox="0 0 800 800">{[180, 250, 330, 395].map((r, i) => <circle key={r} cx="400" cy="400" r={r} strokeDasharray={i === 2 ? "2 10" : undefined} />)}</svg>
      <div aria-hidden className="hero-sun" />
      <p aria-hidden key={`w${at}`} className="hero-word" style={{ "--len": w.word.length } as React.CSSProperties}>{[...w.word].map((c, i) => <span key={i} style={{ "--i": i } as React.CSSProperties}>{c === " " ? "\u00a0" : c}</span>)}</p>
      <canvas ref={canvas} aria-hidden className={`hero-canvas ${state === "live" ? "opacity-100" : "opacity-0"}`} />
      {state !== "live" && <img src={pictureOf(w.id)} alt="" width={900} height={900} className="hero-flat" />}

      <div {...hold} className="hero-copy" aria-live={still ? "polite" : "off"}>
        <div key={at} className="hero-in">
          <h1 className="h-serif">{w.title}</h1>
          <p className="mt-3 max-w-[34ch] text-on-world-2">{w.line}</p>
        </div>
        <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-3">
          <button className="btn btn-world" onClick={() => onFind(w.generic_name)}>Find {w.word.toLowerCase()}</button>
          <Link to="/login" className="rounded font-medium underline underline-offset-4 hover:no-underline">Try the dashboard</Link>
        </div>
      </div>

      <div {...hold} className="hero-stock">
        <p className="font-medium">{w.name}</p>
        <ul key={at} className="hero-in mt-2 divide-y divide-white/25 border-t border-white/40">
          {stock.slice(0, 5).map(({ p, a }) => <li key={p.id} className="flex items-baseline justify-between gap-6 py-1.5"><Link to={`/pharmacies/${p.slug}`} className="truncate hover:underline">{p.name}</Link><span className="tab whitespace-nowrap text-on-world-2">{!a ? "Not stocked" : a.status === "out" || a.status === "expired" ? "None left" : `${count(a.quantity)} units`}</span></li>)}
        </ul>
      </div>

      <div className="hero-controls">
        <button className={round} aria-label="Previous medicine" onClick={() => go(at - 1)}><ChevronLeft size={20} aria-hidden /></button>
        <div className="flex">{WORLDS.map((x, i) => <button key={x.id} aria-label={x.word} aria-current={i === at} onClick={() => go(i)} className="hero-dot" />)}</div>
        <button className={round} aria-label="Next medicine" onClick={() => go(at + 1)}><ChevronRight size={20} aria-hidden /></button>
        {!reduced && <button className={round} aria-label={still ? "Play motion" : "Pause motion"} onClick={() => setStill(!still)}>{still ? <Play size={18} aria-hidden /> : <Pause size={18} aria-hidden />}</button>}
      </div>
      <p aria-hidden className="hero-hint"><MoveHorizontal size={18} /> Drag to turn the tray</p>
    </section>
  );
}
