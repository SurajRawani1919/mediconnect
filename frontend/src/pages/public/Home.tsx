import { Check, Minus, Pause, Play } from "lucide-react";
import { useRef, useState, type CSSProperties } from "react";
import { Link } from "react-router";
import dashboard from "../../assets/dashboard.webp";
import { Hero } from "../../components/Hero";
import { PharmacyLabel } from "../../components/Pharmacy";
import { StockLookup } from "../../components/StockLookup";
import { Loaded } from "../../components/ui";
import { useApi } from "../../lib/api";
import { count, useTitle } from "../../lib/format";
import { useReducedMotion, useScrollProgress } from "../../lib/motion";
import { pictureOf } from "../../lib/packs";
import type { Pharmacy, PublicMedicine } from "../../lib/types";
import { WORLDS } from "../../lib/worlds";

export const ROLE_ROWS: [string, boolean[]][] = [
  ["Look up public stock", [true, true, true, true, true]],
  ["Submit the weekly count", [true, true, true, true, false]],
  ["Edit batches and expiry dates", [true, true, true, false, false]],
  ["Manage pharmacists and team", [true, true, false, false, false]],
  ["Edit licences and the catalogue", [true, false, false, false, false]],
];

export function RoleTable() {
  const roles = ["Super admin", "Owner", "Pharmacist", "Staff", "Customer"];
  return (
    <>
    <dl className="divide-y divide-rule border-y border-rule md:hidden">{ROLE_ROWS.map(([task, cells]) => <div key={task} className="py-4"><dt className="font-semibold">{task}</dt><dd className="mt-0.5 text-ink-2">{cells.every(Boolean) ? "Everyone" : roles.filter((_, i) => cells[i]).join(", ")}</dd></div>)}</dl>
    <div className="hidden overflow-x-auto md:block" tabIndex={0} role="region" aria-label="What each role can do">
      <table className="table min-w-[40rem]">
        <thead><tr><th scope="col"><span className="sr-only">Task</span></th>{roles.map((r) => <th key={r} scope="col" style={{ textAlign: "center" }}>{r}</th>)}</tr></thead>
        <tbody>{ROLE_ROWS.map(([task, cells]) => (
          <tr key={task}><th scope="row" className="!text-base !text-ink">{task}</th>{cells.map((yes, i) => <td key={i}><span className="grid place-items-center">{yes ? <Check size={20} className="text-accent" aria-label="Yes" /> : <Minus size={18} className="text-field" aria-label="No" />}</span></td>)}</tr>
        ))}</tbody>
      </table>
    </div>
    </>
  );
}

/** One full-width colour per medicine; the ghost word and the dish travel as it passes. */
function Band({ index, medicine, onFind }: { index: number; medicine?: PublicMedicine; onFind: (m: string) => void }) {
  const w = WORLDS[index]!, ref = useScrollProgress<HTMLElement>(), has = medicine?.availability.filter((a) => a.status === "in" || a.status === "low") ?? [], units = has.reduce((n, a) => n + a.quantity, 0);
  return (
    <section ref={ref} className={`band world-${index + 1} on-world ${index % 2 ? "band-flip" : ""}`}>
      <p aria-hidden className="band-ghost">{w.word}</p>
      <div className="wrap band-grid">
        <img src={pictureOf(w.id)} alt={`${w.name} pack on a dark dish`} width={900} height={900} loading="lazy" className="band-dish" />
        <div className="band-copy">
          <h2 className="band-word">{w.word}</h2>
          <p className="mt-3 text-lg text-on-world-2">{medicine ? has.length ? `${count(units)} units counted across ${has.length} ${has.length === 1 ? "pharmacy" : "pharmacies"}` : "None left at any pharmacy" : w.form}</p>
          <div className="mt-6 flex flex-wrap gap-3"><button className="btn btn-world" onClick={() => onFind(w.generic_name)}>See who has it</button><Link to="/medicines" className="btn btn-line">All medicines</Link></div>
        </div>
      </div>
    </section>
  );
}

const RING_LINES = ["Every medicine", "Every pharmacy", "One counted shelf"];
/** Pinned while you scroll: the dishes land on the table one by one and the words change. */
function Table() {
  const [step, setStep] = useState(0), ref = useScrollProgress<HTMLElement>(true, (p) => setStep(Math.round(p * 9)));
  const line = RING_LINES[Math.min(2, Math.floor(step / 3.4))]!;
  return (
    <section ref={ref} className="table-scroll" aria-label={RING_LINES.join(", ")}>
      <div className="table-pin on-navy">
        <div aria-hidden className="table-top" />
        <h2 className="sr-only">{RING_LINES.join(". ")}</h2>
        <p aria-hidden key={line} className="table-line hero-in">{line}</p>
        {WORLDS.map((w, i) => <img key={w.id} src={pictureOf(w.id)} alt="" width={900} height={900} loading="lazy" className={`table-dish ${step > i * 0.9 ? "is-down" : ""}`} style={{ "--a": `${i * 60}deg`, "--i": i } as CSSProperties} />)}
      </div>
    </section>
  );
}

const BELT = [1, 15, 9, 28, 5, 32, 12, 31, 21, 23, 16, 29];

export function Home() {
  useTitle();
  const pharmacies = useApi<Pharmacy[]>("/public/pharmacies"), medicines = useApi<PublicMedicine[]>("/public/medicines");
  const [still, setStill] = useState(false), [query, setQuery] = useState("Paracetamol"), counter = useRef<HTMLElement>(null), reduced = useReducedMotion();
  const find = (m: string) => { setQuery(m); counter.current?.scrollIntoView({ behavior: reduced ? "auto" : "smooth" }); };
  return (
    <>
      <Hero still={still} setStill={setStill} onFind={find} />
      {WORLDS.map((w, i) => <Band key={w.id} index={i} medicine={medicines.data?.find((m) => m.id === w.id)} onFind={find} />)}

      <section className="shop on-navy" data-still={still}>
        <div aria-hidden className="shop-shelves">{[0, 1, 2].map((r) => <div key={r} className="shop-shelf">{Array.from({ length: 9 }, (_, i) => <img key={i} src={pictureOf(((r * 9 + i * 5) % 32) + 1)} alt="" width={900} height={900} loading="lazy" />)}</div>)}</div>
        <div className="belt">
          <div aria-hidden className="belt-run">{[...BELT, ...BELT].map((id, i) => <img key={i} src={pictureOf(id)} alt="" width={900} height={900} loading="lazy" />)}</div>
          {!reduced && <button className="belt-pause" aria-label={still ? "Play the belt" : "Pause the belt"} onClick={() => setStill(!still)}>{still ? <Play size={18} aria-hidden /> : <Pause size={18} aria-hidden />}</button>}
        </div>
      </section>
      <section ref={counter} className="on-navy scroll-mt-16 bg-navy text-on-navy">
        <div className="wrap grid items-start gap-x-20 gap-y-10 py-20 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:py-28">
          <div className="lg:sticky lg:top-28"><h2 className="h-poster">Ask the counter</h2><p className="mt-5 max-w-[34ch] text-xl text-on-navy-2">Type a medicine. Every pharmacy answers with its last count.</p></div>
          <div className="text-ink"><StockLookup query={query} setQuery={setQuery} /></div>
        </div>
      </section>

      <Table />

      <section className="border-b border-rule bg-paper-2">
        <div className="wrap grid items-center gap-x-20 gap-y-12 py-20 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:py-28">
          <div className="grid place-items-center lg:place-items-start"><Loaded from={pharmacies} rows={6}>{(p) => p[0] ? <PharmacyLabel pharmacy={p[0]} /> : null}</Loaded></div>
          <div><h2 className="h-poster">One label opens the whole pharmacy</h2><p className="lead mt-5 max-w-[48ch]">Scan it. The code is live.</p></div>
        </div>
      </section>

      <section className="wrap py-20 lg:py-28">
        <div className="flex flex-wrap items-end justify-between gap-x-12 gap-y-4"><h2 className="h-poster max-w-[12ch]">Monday’s shelf, on one screen</h2><p className="lead max-w-[36ch]">Late counts, short stock and dates about to pass come first.</p></div>
        <figure className="mt-12"><img src={dashboard} width={1440} height={900} loading="lazy" alt="The MediConnect overview: a chart of units at each weekly count beside a list of stock that needs attention" className="h-auto w-full rounded-[14px] border border-rule" /><figcaption className="mt-3 text-sm text-muted">The super admin overview in this demo, with sample data</figcaption></figure>
      </section>

      <section className="closing world-5 on-world">
        <img src={pictureOf(5)} alt="" width={900} height={900} loading="lazy" className="closing-a" /><img src={pictureOf(28)} alt="" width={900} height={900} loading="lazy" className="closing-b" />
        <div className="wrap relative"><h2 className="h-serif">Good stock, fewer wasted walks</h2><p aria-hidden className="closing-word">MediConnect</p><Link to="/login" className="btn btn-world mt-8">Choose a demo role</Link></div>
      </section>
    </>
  );
}
