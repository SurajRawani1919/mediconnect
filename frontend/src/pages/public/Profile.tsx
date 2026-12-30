import { Bookmark, BookmarkCheck, Clock, Mail, MapPin, Phone } from "lucide-react";
import { Link, useNavigate, useParams } from "react-router";
import { DataTable } from "../../components/DataTable";
import { LicencePanel, PharmacistRow, PharmacyLabel } from "../../components/Pharmacy";
import { Loaded, Mark, Notice, StatusChip, StockMeter, useToast } from "../../components/ui";
import { api, useApi } from "../../lib/api";
import { useAuth } from "../../lib/auth";
import { count, date, dateTime, money, since, useTitle } from "../../lib/format";
import type { PharmacyProfile, User } from "../../lib/types";
import { NotFound } from "./NotFound";

export function SaveButton({ id, name }: { id: number; name: string }) {
  const { user, setUser } = useAuth(), go = useNavigate(), toast = useToast(), saved = !!user?.saved.includes(id);
  async function toggle() {
    if (!user) return go("/login", { state: { from: location.pathname.slice(import.meta.env.BASE_URL.length - 1) } });
    try { setUser(await api<User>(saved ? "DELETE" : "PUT", `/account/saved/${id}`)); toast(saved ? `${name} removed from your saved list` : `${name} saved to your account`); }
    catch (e) { toast((e as Error).message); }
  }
  return <button className="btn btn-plain" aria-pressed={saved} onClick={toggle}>{saved ? <BookmarkCheck size={18} aria-hidden /> : <Bookmark size={18} aria-hidden />}{saved ? "Saved" : "Save pharmacy"}</button>;
}

export function Profile() {
  const { slug = "" } = useParams(), profile = useApi<PharmacyProfile>(`/public/pharmacies/${encodeURIComponent(slug)}`);
  useTitle(profile.data?.name ?? "Pharmacy");
  if (profile.error?.status === 404) return <NotFound title="No pharmacy at this address" />;
  return <Loaded from={profile} rows={8}>{(p) => (
    <div className="wrap pb-24 pt-10">
      <p className="rounded-[10px] bg-low-soft px-4 py-3 font-medium text-low"><strong>DEMO DATA.</strong> {p.name} does not exist. Its people, licence and stock are made up for this demonstration.</p>
      <header className="flex flex-wrap items-center gap-x-7 gap-y-5 py-10">
        <Mark name={p.name} id={p.id} size={88} />
        <div className="min-w-0 flex-1 basis-72"><h1 className="h-page">{p.name}</h1><p className="lead mt-2 max-w-[56ch]">{p.about}</p></div>
        <SaveButton id={p.id} name={p.name} />
      </header>
      <div className="grid gap-x-12 gap-y-12 lg:grid-cols-[minmax(0,1fr)_24rem]">
        <div className="order-2 min-w-0 space-y-12 lg:order-1">
          <section aria-labelledby="stock">
            <div className="mb-5 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1"><h2 id="stock" className="h-item">Medicine availability</h2><p className="text-ink-2">{p.last_inventory_update ? <>Last updated <time dateTime={p.last_inventory_update}>{dateTime(p.last_inventory_update)}</time></> : "Not counted yet"}</p></div>
            <DataTable name="stock" rows={p.stock} pageSize={8} empty={<Notice title="Nothing on the shelf yet">This pharmacy has not added any stock.</Notice>}
              search={(m) => `${m.name} ${m.generic_name} ${m.category}`}
              filters={[{ key: "status", label: "Status", options: [{ value: "in", label: "In stock" }, { value: "low", label: "Low stock" }, { value: "out", label: "Out of stock" }, { value: "expired", label: "Expired" }], test: (m, v) => m.status === v }]}
              columns={[
                { key: "name", label: "Medicine", sort: (m) => m.name, cell: (m) => <div><p className="font-semibold">{m.name}</p><p className="text-sm text-muted">{m.generic_name}{m.prescription_required && ", prescription needed"}</p></div> },
                { key: "qty", label: "Units", sort: (m) => m.quantity, cell: (m) => <div className="flex w-32 items-center gap-3"><StockMeter quantity={m.quantity} status={m.status} /><span className="num w-8 text-right">{count(m.quantity)}</span></div> },
                { key: "mrp", label: "MRP (demo)", right: true, sort: (m) => m.mrp, cell: (m) => <span className="tab">{money(m.mrp)}</span> },
                { key: "expiry", label: "Expires", sort: (m) => m.expiry_date, cell: (m) => <span className="whitespace-nowrap">{date(m.expiry_date)}</span> },
                { key: "status", label: "Status", cell: (m) => <StatusChip status={m.status} /> },
              ]} />
          </section>
          <section aria-labelledby="people"><h2 id="people" className="h-item">Pharmacists on duty</h2>
            {p.pharmacists.length ? <ul className="mt-5 grid gap-6 sm:grid-cols-2">{p.pharmacists.map((x) => <li key={x.id}><PharmacistRow person={x} /></li>)}</ul> : <p className="mt-3 text-ink-2">No pharmacist has been added yet.</p>}
            <p className="mt-5 text-sm text-muted">Fictional people with demo registration numbers.</p>
          </section>
        </div>
        <aside className="order-1 space-y-6 lg:order-2" aria-label="Pharmacy details">
          <PharmacyLabel pharmacy={p} />
          <ul className="space-y-3 text-ink-2">
            {([[MapPin, p.address], [Clock, p.hours], [Phone, `${p.phone} (demo number)`], [Mail, `${p.email} (demo address)`]] as const).map(([Icon, v]) => <li key={v} className="flex gap-3"><Icon size={18} aria-hidden className="mt-1 flex-none text-muted" /><span className="min-w-0 break-words">{v}</span></li>)}
            <li className="pl-[30px]">Shelf counted {since(p.last_inventory_update).toLowerCase()}</li>
          </ul>
          <LicencePanel pharmacy={p} />
        </aside>
      </div>
      <p className="mt-14 border-t border-rule pt-6"><Link to="/pharmacies" className="link">All pharmacies</Link></p>
    </div>
  )}</Loaded>;
}
