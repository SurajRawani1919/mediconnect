import { Download } from "lucide-react";
import { Link } from "react-router";
import { CategoryBars, StatusBar, StatusLegend, UnitsLine } from "../../components/Charts";
import { DataTable } from "../../components/DataTable";
import { Loaded, Notice, STATUS, StatusChip } from "../../components/ui";
import { useApi } from "../../lib/api";
import { can, useAuth } from "../../lib/auth";
import { count, csv, date, daysUntil, download, money, since, useTitle } from "../../lib/format";
import type { Alert, InventoryItem, Medicine, Overview as Data, Pharmacy, Status } from "../../lib/types";
import { AlertList, AppHead } from "./Dashboard";

const today = () => new Date().toLocaleDateString("en-CA");

export function Overview() {
  useTitle("Overview");
  const data = useApi<Data>("/overview"), alerts = useApi<Alert[]>("/alerts");
  return (
    <>
      <AppHead title="Overview"><Link to="/app/weekly-count" className="btn btn-primary btn-sm">Start a weekly count</Link></AppHead>
      <Loaded from={data} rows={9}>{(d) => (
        <div className="space-y-6">
          <dl className="panel grid grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr_1fr]">
            <div className="col-span-2 px-5 py-4 lg:col-span-1"><dt className="text-sm text-muted">Stock value at MRP (demo)</dt><dd className="tab mt-1 text-2xl font-semibold">{money(d.value)}</dd></div>
            {(Object.keys(STATUS) as Status[]).map((s) => <Link key={s} to={`/app/inventory?status=${s}`} className="block border-t border-rule px-5 py-4 -outline-offset-2 hover:bg-paper-2 lg:border-l lg:border-t-0"><dt className="text-sm text-muted">{STATUS[s].label}</dt><dd className="tab mt-1 text-2xl font-semibold">{count(d.statuses[s])} <span className="text-sm font-normal text-muted">of {count(d.lines)} lines</span></dd></Link>)}
          </dl>
          <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
            <section className="panel min-w-0 p-6"><h2 className="h-panel mb-3">Units at each weekly count</h2><UnitsLine points={d.weekly} /></section>
            <section className="panel"><h2 className="h-panel border-b border-rule px-5 py-4">Needs attention</h2><Loaded from={alerts}>{(a) => <AlertList alerts={a} limit={5} />}</Loaded></section>
          </div>
          <section className="panel overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rule px-5 py-4"><h2 className="h-panel">{d.by_pharmacy.length > 1 ? "Shelf by pharmacy" : "Your shelf"}</h2><StatusLegend /></div>
            <table className="table stack"><thead><tr><th scope="col">Pharmacy</th><th scope="col">Last count</th><th scope="col" className="w-2/5">Lines by status</th><th scope="col" className="right">Units</th></tr></thead>
              <tbody>{d.by_pharmacy.map((p) => <tr key={p.id}><td data-label="Pharmacy" className="font-medium">{p.name}</td><td data-label="Last count"><span className={p.due ? "font-medium text-low" : ""}>{since(p.last_update)}{p.due && ", due"}</span></td><td data-label="Lines"><StatusBar counts={p} /></td><td data-label="Units" className="right tab">{count(p.units)}</td></tr>)}</tbody></table>
          </section>
        </div>
      )}</Loaded>
    </>
  );
}

export function Reports() {
  useTitle("Reports");
  const { user } = useAuth(), data = useApi<Data>("/overview"), stock = useApi<InventoryItem[]>("/inventory"), medicines = useApi<Medicine[]>("/medicines"), pharmacies = useApi<Pharmacy[]>("/pharmacies");
  const m = new Map(medicines.data?.map((x) => [x.id, x])), p = new Map(pharmacies.data?.map((x) => [x.id, x.name]));
  const ready = !!(stock.data && medicines.data && pharmacies.data);
  const table = (rows: InventoryItem[]) => csv([["DEMO DATA, fictional records"], ["Pharmacy", "Medicine", "Generic name", "Category", "Batch", "Quantity", "Reorder level", "Expires", "Status", "MRP"],
    ...rows.map((i) => { const x = m.get(i.medicine_id)!; return [p.get(i.pharmacy_id) ?? "", x.name, x.generic_name, x.category, i.batch_no, i.quantity, i.reorder_level, i.expiry_date, STATUS[i.status].label, x.mrp]; })]);
  const expiring = (stock.data ?? []).filter((i) => daysUntil(i.expiry_date) <= 60).sort((a, b) => a.expiry_date.localeCompare(b.expiry_date));
  const reorder = (stock.data ?? []).filter((i) => i.status === "low" || i.status === "out");
  const joined = { data: ready ? expiring : undefined, error: stock.error ?? medicines.error ?? pharmacies.error, reload: () => { stock.reload(); medicines.reload(); pharmacies.reload(); } };
  return (
    <>
      <AppHead title="Reports">{([["All stock", "stock", stock.data ?? []], ["Reorder list", "reorder", reorder], ["Expiry list", "expiry", expiring]] as const).map(([label, file, rows]) => <button key={file} disabled={!ready} className="btn btn-plain btn-sm" onClick={() => download(`mediconnect-demo-${file}-${today()}.csv`, table([...rows]))}><Download size={16} aria-hidden />{label} CSV</button>)}</AppHead>
      <div className="space-y-6">
        <Loaded from={data}>{(d) => (
          <div className="grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
            <section className="panel p-6"><h2 className="h-panel mb-5">Units by category</h2>{d.by_category.length ? <CategoryBars rows={d.by_category} /> : <p className="text-ink-2">Add stock to see this.</p>}</section>
            <section className="panel p-6"><h2 className="h-panel mb-5">Lines by status</h2><ul className="space-y-4">{d.by_pharmacy.map((x) => <li key={x.id}><p className="mb-1.5 flex justify-between gap-4"><span>{x.name}</span><span className="tab text-ink-2">{x.in + x.low + x.out + x.expired} lines</span></p><StatusBar counts={x} /></li>)}</ul><div className="mt-6"><StatusLegend /></div></section>
          </div>
        )}</Loaded>
        <section><h2 className="h-panel mb-3">Expired, or within 60 days of it</h2>
          <Loaded from={joined}>{(rows) => <DataTable name="expiry list" rows={rows} empty={<Notice title="No dates to worry about">Nothing on the shelf expires in the next 60 days.</Notice>} columns={[
            { key: "medicine", label: "Medicine", sort: (i) => m.get(i.medicine_id)!.name, cell: (i) => <span className="font-medium">{m.get(i.medicine_id)!.name}</span> },
            { key: "pharmacy", label: "Pharmacy", sort: (i) => p.get(i.pharmacy_id)!, cell: (i) => p.get(i.pharmacy_id) },
            { key: "batch", label: "Batch", cell: (i) => <span className="num">{i.batch_no}</span> },
            { key: "qty", label: "Units", right: true, sort: (i) => i.quantity, cell: (i) => <span className="tab">{count(i.quantity)}</span> },
            { key: "expires", label: "Expires", sort: (i) => i.expiry_date, cell: (i) => { const n = daysUntil(i.expiry_date); return <span>{date(i.expiry_date)}, {n < 0 ? `${-n} days ago` : `in ${n} days`}</span>; } },
            { key: "state", label: "Status", cell: (i) => <StatusChip status={i.status} /> },
          ]} />}</Loaded></section>
        {can(user, "audit") && <p className="text-ink-2">Looking for who changed what? <Link className="link" to="/app/audit-log">Open the audit log</Link></p>}
      </div>
    </>
  );
}
