import { useState } from "react";
import { Link } from "react-router";
import { DataTable } from "../../components/DataTable";
import { MedicinePicture } from "../../components/MedicinePicture";
import { PageHead } from "../../components/PublicLayout";
import { Dialog, Loaded, Notice, StatusChip } from "../../components/ui";
import { useApi } from "../../lib/api";
import { count, date, money, useTitle } from "../../lib/format";
import type { Pharmacy, PublicMedicine } from "../../lib/types";

const sellable = (m: PublicMedicine) => m.availability.filter((a) => a.status === "in" || a.status === "low");

export function Medicines() {
  useTitle("Medicines");
  const medicines = useApi<PublicMedicine[]>("/public/medicines"), pharmacies = useApi<Pharmacy[]>("/public/pharmacies");
  const [open, setOpen] = useState<PublicMedicine | null>(null);
  return (
    <>
      <PageHead title="Medicine catalogue" world={2} art={5}>Invented brands with demo prices. This is not medical advice, and nothing here can be bought.</PageHead>
      <div className="wrap pb-24">
        <div className="panel overflow-hidden border-0">
          <Loaded from={medicines} rows={10}>{(rows) => (
            <DataTable name="medicines" rows={rows} pageSize={12} empty={<Notice title="The catalogue is empty" />}
              search={(m) => `${m.name} ${m.generic_name} ${m.manufacturer} ${m.composition}`}
              filters={[
                { key: "category", label: "Category", options: [...new Set(rows.map((m) => m.category))].sort().map((c) => ({ value: c, label: c })), test: (m, v) => m.category === v },
                { key: "rx", label: "Prescription", options: [{ value: "yes", label: "Needed" }, { value: "no", label: "Not needed" }], test: (m, v) => m.prescription_required === (v === "yes") },
                { key: "stock", label: "Availability", options: [{ value: "yes", label: "In stock somewhere" }, { value: "no", label: "Out everywhere" }], test: (m, v) => sellable(m).length > 0 === (v === "yes") },
              ]}
              columns={[
                { key: "name", label: "Medicine", sort: (m) => m.name, cell: (m) => <div className="flex items-center gap-4"><MedicinePicture medicine={m} className="size-16" /><div><button className="rounded text-left font-semibold hover:text-accent hover:underline" onClick={() => setOpen(m)}>{m.name}</button><p className="text-sm text-muted">{m.generic_name}</p></div></div> },
                { key: "category", label: "Category", sort: (m) => m.category, cell: (m) => m.category },
                { key: "maker", label: "Manufacturer", sort: (m) => m.manufacturer, cell: (m) => m.manufacturer },
                { key: "rx", label: "Prescription", cell: (m) => (m.prescription_required ? "Needed" : "Not needed") },
                { key: "mrp", label: "MRP (demo)", right: true, sort: (m) => m.mrp, cell: (m) => <span className="tab">{money(m.mrp)}</span> },
                { key: "at", label: "In stock at", right: true, sort: (m) => sellable(m).length, cell: (m) => { const n = sellable(m).length; return <button className="link tab whitespace-nowrap rounded" onClick={() => setOpen(m)}>{n ? `${n} of ${pharmacies.data?.length ?? 5} stores` : "No stores"}</button>; } },
              ]} />
          )}</Loaded>
        </div>
      </div>
      {open && (
        <Dialog title={open.name} wide onClose={() => setOpen(null)}>
          <MedicinePicture medicine={open} className="mb-6 h-56 w-full" />
          <dl className="grid gap-x-8 gap-y-3 sm:grid-cols-2">
            {[["Generic name", open.generic_name], ["Composition", open.composition], ["Manufacturer", open.manufacturer], ["Pack", open.form], ["MRP (demo)", money(open.mrp)], ["Prescription", open.prescription_required ? "Needed" : "Not needed"]].map(([t, d]) => <div key={t}><dt className="text-sm text-muted">{t}</dt><dd>{d}</dd></div>)}
          </dl>
          <h3 className="h-panel mt-7 border-t border-rule pt-5">Where to find it</h3>
          {open.availability.length === 0 ? <p className="mt-2 text-ink-2">No demo pharmacy stocks this.</p> : (
            <ul className="mt-2 divide-y divide-rule">{open.availability.map((a) => { const p = pharmacies.data?.find((x) => x.id === a.pharmacy_id); return p && <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 py-3"><div><Link className="font-medium hover:underline" to={`/pharmacies/${p.slug}`}>{p.name}</Link><p className="text-sm text-muted">{count(a.quantity)} units, expires {date(a.expiry_date)}</p></div><StatusChip status={a.status} /></li>; })}</ul>
          )}
        </Dialog>
      )}
    </>
  );
}
