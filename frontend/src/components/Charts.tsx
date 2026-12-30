import { useEffect, useId, useRef, useState, type PointerEvent } from "react";
import { count, date } from "../lib/format";
import type { Overview, Status } from "../lib/types";
import { STATUS } from "./ui";

const shortDay = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short" });
const day = (d: string) => shortDay.format(new Date(`${d}T00:00`));

function AsTable({ head, rows }: { head: [string, string]; rows: [string, string][] }) {
  return (
    <details className="mt-3 text-sm">
      <summary className="w-fit rounded text-muted hover:text-ink">Show as a table</summary>
      <table className="table mt-2"><thead><tr><th scope="col">{head[0]}</th><th scope="col" className="right">{head[1]}</th></tr></thead>
        <tbody>{rows.map(([a, b]) => <tr key={a}><td>{a}</td><td className="right tab">{b}</td></tr>)}</tbody></table>
    </details>
  );
}

export function UnitsLine({ points }: { points: Overview["weekly"] }) {
  const [at, setAt] = useState<number | null>(null), id = useId();
  // Drawn at its real width, so labels stay the same size on a phone
  const box = useRef<HTMLElement>(null), [W, setW] = useState(640);
  useEffect(() => {
    if (!box.current) return;
    const watch = new ResizeObserver(([e]) => setW(Math.max(240, Math.round(e.contentRect.width))));
    watch.observe(box.current);
    return () => watch.disconnect();
  }, []);
  const H = 240, L = 52, R = 16, T = 14, B = 30;
  const top = Math.max(...points.map((p) => p.units), 1);
  const step = [50, 100, 200, 250, 500, 1000, 2000, 2500, 5000, 10_000].find((s) => top / s <= 4) ?? Math.ceil(top / 4), max = Math.ceil(top / step) * step;
  const x = (i: number) => L + (points.length > 1 ? (i / (points.length - 1)) * (W - L - R) : (W - L - R) / 2), y = (v: number) => T + (1 - v / max) * (H - T - B);
  const move = (e: PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect(), px = ((e.clientX - r.left) / r.width) * W;
    setAt(Math.max(0, Math.min(points.length - 1, Math.round(((px - L) / (W - L - R)) * (points.length - 1)))));
  };
  const last = points.length - 1, focus = at ?? last, p = points[focus];
  if (!p) return <p ref={box as never} className="py-10 text-center text-ink-2">The first weekly count will start this chart.</p>;
  return (
    <figure ref={box}>
      <p className="tab text-ink-2" aria-live="off"><span className="text-2xl font-semibold text-ink">{count(p.units)}</span> units, week to {date(p.date)}</p>
      <svg viewBox={`0 0 ${W} ${H}`} className="mt-3 block w-full touch-pan-y" role="img" aria-labelledby={id} onPointerMove={move} onPointerLeave={() => setAt(null)}>
        <title id={id}>{`Units on the shelf at each weekly count, from ${count(points[0].units)} to ${count(points[last].units)}`}</title>
        {Array.from({ length: max / step + 1 }, (_, i) => i * step).map((v) => (
          <g key={v}><line x1={L} x2={W - R} y1={y(v)} y2={y(v)} className="stroke-rule" /><text x={L - 10} y={y(v) + 4} textAnchor="end" className="tab fill-muted text-[13px]">{count(v)}</text></g>
        ))}
        {points.map((pt, i) => (last - i) % 2 === 0 && <text key={pt.date} x={x(i)} y={H - 8} textAnchor={i === last ? "end" : i === 0 ? "start" : "middle"} className="fill-muted text-[13px]">{day(pt.date)}</text>)}
        {at !== null && <line x1={x(at)} x2={x(at)} y1={T} y2={H - B} className="stroke-field" />}
        <polyline points={points.map((pt, i) => `${x(i)},${y(pt.units)}`).join(" ")} fill="none" strokeWidth={2} strokeLinejoin="round" className="stroke-accent" />
        <circle cx={x(focus)} cy={y(p.units)} r={5} strokeWidth={2} className="fill-accent stroke-paper" />
      </svg>
      <AsTable head={["Week to", "Units"]} rows={points.map((pt) => [date(pt.date), count(pt.units)])} />
    </figure>
  );
}

export function CategoryBars({ rows }: { rows: Overview["by_category"] }) {
  const max = Math.max(...rows.map((r) => r.units), 1);
  return (
    <ul className="space-y-3">
      {rows.map((r) => (
        <li key={r.category} className="grid grid-cols-[7.5rem_1fr_3.5rem] items-center gap-3">
          <span className="truncate text-ink-2">{r.category}</span>
          <span className="h-3" aria-hidden><span className="block h-full origin-left rounded-r-sm bg-accent" style={{ transform: `scaleX(${r.units / max})` }} /></span>
          <span className="tab text-right">{count(r.units)}</span>
        </li>
      ))}
    </ul>
  );
}

const ORDER: Status[] = ["in", "low", "out", "expired"];
export function StatusBar({ counts }: { counts: Record<Status, number> }) {
  const shown = ORDER.filter((s) => counts[s] > 0);
  if (!shown.length) return <span className="text-muted">No stock yet</span>;
  return (
    <span role="img" aria-label={shown.map((s) => `${counts[s]} ${STATUS[s].label.toLowerCase()}`).join(", ")} title={shown.map((s) => `${STATUS[s].label}: ${counts[s]}`).join("\n")} className="flex h-3 w-full min-w-32 gap-0.5">
      {shown.map((s) => <span key={s} className={`rounded-sm ${STATUS[s].mark}`} style={{ flexGrow: counts[s], flexBasis: 0 }} />)}
    </span>
  );
}
export function StatusLegend() {
  return <ul className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-ink-2">{ORDER.map((s) => <li key={s} className="flex items-center gap-2"><span aria-hidden className={`size-3 rounded-sm ${STATUS[s].mark}`} />{STATUS[s].label}</li>)}</ul>;
}
