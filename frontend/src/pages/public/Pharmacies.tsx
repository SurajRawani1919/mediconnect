import { Clock, MapPin, Search } from "lucide-react";
import { Link, useSearchParams } from "react-router";
import { PageHead } from "../../components/PublicLayout";
import { Loaded, Mark, Notice } from "../../components/ui";
import { useApi } from "../../lib/api";
import { plural, since, useTitle } from "../../lib/format";
import type { Pharmacy } from "../../lib/types";

export function PharmacyCard({ pharmacy: p }: { pharmacy: Pharmacy }) {
  return (
    <article className="grid gap-x-8 gap-y-4 py-7 md:grid-cols-[auto_minmax(0,1fr)_16rem] md:items-center">
      <Mark name={p.name} id={p.id} size={64} />
      <div><h2 className="h-item"><Link to={`/pharmacies/${p.slug}`} className="rounded hover:text-accent hover:underline">{p.name}</Link></h2><p className="mt-1 max-w-[56ch] text-ink-2">{p.about}</p></div>
      <ul className="space-y-1 text-sm text-ink-2">
        <li className="flex gap-2"><MapPin size={16} aria-hidden className="mt-0.5 flex-none text-muted" />{p.address}</li>
        <li className="flex gap-2"><Clock size={16} aria-hidden className="mt-0.5 flex-none text-muted" />{p.hours}</li>
        <li className="pl-6 text-muted">Shelf counted {since(p.last_inventory_update).toLowerCase()}</li>
      </ul>
    </article>
  );
}

export function Pharmacies() {
  useTitle("Pharmacies");
  const list = useApi<Pharmacy[]>("/public/pharmacies"), [params, setParams] = useSearchParams();
  const q = params.get("q") ?? "", city = params.get("city") ?? "";
  const set = (k: string, v: string) => setParams((old) => { const n = new URLSearchParams(old); if (v) n.set(k, v); else n.delete(k); return n; }, { replace: true });
  return (
    <>
      <PageHead world={1} art={1} title="Pharmacies">Five fictional stores around Noida, Greater Noida and Ghaziabad, each with a public page.</PageHead>
      <div className="wrap pb-24">
        <Loaded from={list}>{(all) => {
          const cities = [...new Set(all.map((p) => p.city))].sort();
          const shown = all.filter((p) => (!city || p.city === city) && `${p.name} ${p.address} ${p.about}`.toLowerCase().includes(q.trim().toLowerCase()));
          return (
            <>
              <div className="flex flex-wrap items-end gap-4 border-b border-field pb-6">
                <label className="relative w-full sm:w-80"><span className="mb-1.5 block font-medium">Search</span><Search size={18} aria-hidden className="pointer-events-none absolute bottom-3.5 left-3.5 text-muted" /><input type="search" className="field" style={{ paddingLeft: "2.5rem" }} value={q} onChange={(e) => set("q", e.target.value)} /></label>
                <label><span className="mb-1.5 block font-medium">City</span><select className="field" value={city} onChange={(e) => set("city", e.target.value)}><option value="">All cities</option>{cities.map((c) => <option key={c}>{c}</option>)}</select></label>
                <p className="pb-2.5 text-ink-2 sm:ml-auto" aria-live="polite">{plural(shown.length, "pharmacy", "pharmacies")}</p>
              </div>
              {shown.length ? <div className="divide-y divide-rule">{shown.map((p) => <PharmacyCard key={p.id} pharmacy={p} />)}</div>
                : <Notice title="No pharmacy matches" action={<button className="btn btn-plain" onClick={() => setParams({}, { replace: true })}>Clear the search</button>}>Try another name or city.</Notice>}
            </>
          );
        }}</Loaded>
      </div>
    </>
  );
}
