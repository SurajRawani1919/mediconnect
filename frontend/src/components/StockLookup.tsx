import { Search } from "lucide-react";
import { useId } from "react";
import { Link } from "react-router";
import { useApi } from "../lib/api";
import { count } from "../lib/format";
import type { Pharmacy, PublicMedicine } from "../lib/types";
import { MedicinePicture } from "./MedicinePicture";
import { Loaded, StatusChip, StockMeter } from "./ui";

const EXAMPLES = ["Paracetamol", "Metformin", "Insulin glargine"];

/** The product doing its one job: name a medicine, see which pharmacy has it. */
export function StockLookup({ query, setQuery }: { query: string; setQuery: (q: string) => void }) {
  const medicines = useApi<PublicMedicine[]>("/public/medicines"), pharmacies = useApi<Pharmacy[]>("/public/pharmacies");
  const id = useId(), q = query.trim().toLowerCase();
  const both = { data: medicines.data && pharmacies.data ? { m: medicines.data, p: pharmacies.data } : undefined, error: medicines.error ?? pharmacies.error, reload: () => { medicines.reload(); pharmacies.reload(); } };

  return (
    <section aria-label="Check stock" className="rounded-[20px] border border-rule bg-paper-2 p-4 sm:p-6">
      <label htmlFor={id} className="mb-2 block font-medium">Medicine or generic name</label>
      <div className="relative">
        <Search size={20} aria-hidden className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted" />
        <input id={id} type="search" autoComplete="off" className="field text-lg" style={{ paddingLeft: "3rem", minHeight: "3.25rem" }} value={query} onChange={(e) => setQuery(e.target.value)} />
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {EXAMPLES.map((x) => <button key={x} aria-pressed={q === x.toLowerCase()} onClick={() => setQuery(x)} className="min-h-11 rounded-lg border border-rule bg-paper px-3 text-sm hover:border-field aria-pressed:border-accent aria-pressed:bg-accent-soft aria-pressed:text-accent-deep">{x}</button>)}
      </div>
      <div className="mt-5 min-h-[21rem]" aria-live="polite">
        <Loaded from={both}>{({ m, p }) => {
          const match = q ? m.find((x) => x.name.toLowerCase().startsWith(q) || x.generic_name.toLowerCase().startsWith(q)) ?? m.find((x) => `${x.name} ${x.generic_name}`.toLowerCase().includes(q)) : undefined;
          if (!match) return <p className="py-16 text-center text-ink-2">{q ? <>No demo medicine matches “{query.trim()}”. <Link className="link" to="/medicines">See the full catalogue</Link></> : "Type a medicine to see who has it"}</p>;
          const rank = { in: 0, low: 1, out: 2, expired: 3, none: 4 };
          const rows = p.map((x) => ({ p: x, a: match.availability.find((a) => a.pharmacy_id === x.id) })).sort((a, b) => rank[a.a?.status ?? "none"] - rank[b.a?.status ?? "none"] || (b.a?.quantity ?? 0) - (a.a?.quantity ?? 0));
          return (
            <>
              <div className="flex items-center gap-4"><MedicinePicture medicine={match} className="size-20" /><p><strong className="block text-lg font-semibold">{match.name}</strong> <span className="text-ink-2">{match.form}</span></p></div>
              <ul className="mt-3 divide-y divide-rule">
                {rows.slice(0, 5).map(({ p: x, a }) => (
                  <li key={x.id} className="grid grid-cols-[1fr_auto] items-center gap-x-5 gap-y-1.5 py-2.5">
                    <div className="min-w-0"><Link to={`/pharmacies/${x.slug}`} className="font-medium hover:underline">{x.name}</Link><p className="text-sm text-muted">{x.city}</p></div>
                    {a ? <div className="w-32 text-right"><StatusChip status={a.status} />{(a.status === "in" || a.status === "low") && <div className="mt-1.5 flex items-center gap-2"><StockMeter quantity={a.quantity} status={a.status} /><span className="num text-sm">{count(a.quantity)}</span></div>}</div>
                      : <span className="text-sm text-muted">Not stocked</span>}
                  </li>
                ))}
              </ul>
            </>
          );
        }}</Loaded>
      </div>
    </section>
  );
}
