import { Pencil, Plus, Trash2 } from "lucide-react";
import { useState, type ReactNode } from "react";
import { DataTable } from "../../components/DataTable";
import { Confirm, Dialog, Loaded, Notice, RecordForm, STATUS, StatusChip, StockMeter, useToast, type FieldSpec } from "../../components/ui";
import { api, useApi } from "../../lib/api";
import { can, useAuth } from "../../lib/auth";
import { count, date, dateTime, plural, since } from "../../lib/format";
import type { InventoryItem, Medicine, Pharmacy, Status, StockUpdate } from "../../lib/types";
import { AppHead } from "./Dashboard";

function useShelf() {
  const stock = useApi<InventoryItem[]>("/inventory"), medicines = useApi<Medicine[]>("/medicines"), pharmacies = useApi<Pharmacy[]>("/pharmacies");
  return {
    data: stock.data && medicines.data && pharmacies.data ? {
      pharmacies: pharmacies.data, medicines: medicines.data,
      rows: stock.data.flatMap((i) => { const medicine = medicines.data!.find((m) => m.id === i.medicine_id), pharmacy = pharmacies.data!.find((p) => p.id === i.pharmacy_id); return medicine && pharmacy ? [{ ...i, medicine, pharmacy }] : []; }),
    } : undefined,
    error: stock.error ?? medicines.error ?? pharmacies.error,
    reload: () => { stock.reload(); medicines.reload(); pharmacies.reload(); },
  };
}
type Row = InventoryItem & { medicine: Medicine; pharmacy: Pharmacy };

const STOCK_FIELDS: FieldSpec[] = [
  { name: "batch_no", label: "Batch number", maxLength: 40, hint: "Like DEMO-B12345" },
  { name: "expiry_date", label: "Expiry date", type: "date" },
  { name: "quantity", label: "Units on the shelf", type: "number", min: 0, max: 100000 },
  { name: "reorder_level", label: "Reorder level", type: "number", min: 0, max: 100000, hint: "At or under this counts as low" },
];

export function Inventory() {
  const { user } = useAuth(), shelf = useShelf(), toast = useToast(), edit = can(user, "editStock");
  const [adding, setAdding] = useState(false), [editing, setEditing] = useState<Row | null>(null), [removing, setRemoving] = useState<Row | null>(null);
  return (
    <>
      <AppHead title="Inventory">{edit && <button className="btn btn-primary btn-sm" onClick={() => setAdding(true)}><Plus size={16} aria-hidden />Add stock</button>}</AppHead>
      <Loaded from={shelf} rows={10}>{({ rows, medicines, pharmacies }) => {
        const many = pharmacies.length > 1;
        return (
          <>
            <DataTable<Row> name="inventory" rows={rows} empty={<Notice title="The shelf is empty">{edit ? "Add the first medicine to start counting." : "Ask your owner or pharmacist to add stock."}</Notice>}
              search={(i) => `${i.medicine.name} ${i.medicine.generic_name} ${i.batch_no}`}
              filters={[
                { key: "status", label: "Status", options: (Object.keys(STATUS) as Status[]).map((s) => ({ value: s, label: STATUS[s].label })), test: (i, v) => i.status === v },
                ...(many ? [{ key: "pharmacy", label: "Pharmacy", options: pharmacies.map((p) => ({ value: String(p.id), label: p.name })), test: (i: Row, v: string) => i.pharmacy_id === Number(v) }] : []),
              ]}
              columns={[
                { key: "medicine", label: "Medicine", sort: (i) => i.medicine.name, cell: (i) => <div><p className="font-medium">{i.medicine.name}</p><p className="text-sm text-muted">{i.medicine.generic_name}</p></div> },
                ...(many ? [{ key: "at", label: "Pharmacy", sort: (i: Row) => i.pharmacy.name, cell: (i: Row) => i.pharmacy.name }] : []),
                { key: "batch", label: "Batch", cell: (i) => <span className="num whitespace-nowrap">{i.batch_no}</span> },
                { key: "qty", label: "Units", sort: (i) => i.quantity, cell: (i) => <div className="flex w-32 items-center gap-3"><StockMeter quantity={i.quantity} status={i.status} reorder={i.reorder_level} /><span className="num w-8 text-right">{count(i.quantity)}</span></div> },
                { key: "expires", label: "Expires", sort: (i) => i.expiry_date, cell: (i) => <span className="whitespace-nowrap">{date(i.expiry_date)}</span> },
                { key: "state", label: "Status", cell: (i) => <StatusChip status={i.status} /> },
                { key: "act", label: "", right: true, cell: (i) => <span className="inline-flex gap-2"><button className="icon-btn" aria-label={`Edit ${i.medicine.name} at ${i.pharmacy.name}`} onClick={() => setEditing(i)}><Pencil size={16} aria-hidden /></button>{edit && <button className="icon-btn" aria-label={`Remove ${i.medicine.name} from ${i.pharmacy.name}`} onClick={() => setRemoving(i)}><Trash2 size={16} aria-hidden /></button>}</span> },
              ]} />
            {adding && <Dialog title="Add stock" wide onClose={() => setAdding(false)}><RecordForm submit="Add stock" onCancel={() => setAdding(false)} values={{ pharmacy_id: many ? "" : pharmacies[0]?.id }}
              onSubmit={async (v) => { await api("POST", "/inventory", v); setAdding(false); toast("Stock added"); }}
              fields={[{ name: "pharmacy_id", label: "Pharmacy", type: "select", disabled: !many, options: pharmacies.map((p) => ({ value: p.id, label: p.name })) }, { name: "medicine_id", label: "Medicine", type: "select", options: medicines.map((m) => ({ value: m.id, label: m.name })) }, ...STOCK_FIELDS]} /></Dialog>}
            {editing && <Dialog title={`${editing.medicine.name}, ${editing.pharmacy.name}`} wide onClose={() => setEditing(null)}><RecordForm submit="Save changes" onCancel={() => setEditing(null)} values={{ ...STOCK_FIELDS.reduce((o, f) => ({ ...o, [f.name]: editing[f.name as keyof InventoryItem] }), {}) }}
              onSubmit={async (v) => { await api("PATCH", `/inventory/${editing.id}`, edit ? v : { quantity: v.quantity }); setEditing(null); toast(`${editing.medicine.name} updated`); }}
              fields={STOCK_FIELDS.map((f) => ({ ...f, disabled: !edit && f.name !== "quantity" }))} /></Dialog>}
            {removing && <Confirm title={`Remove ${removing.medicine.name}?`} action="Remove stock line" onClose={() => setRemoving(null)} onConfirm={async () => { await api("DELETE", `/inventory/${removing.id}`); toast(`${removing.medicine.name} removed`); }}>This takes all {count(removing.quantity)} units off the {removing.pharmacy.name} shelf and its public page. The audit log keeps a record.</Confirm>}
          </>
        );
      }}</Loaded>
    </>
  );
}

export function WeeklyCount() {
  const shelf = useShelf(), history = useApi<StockUpdate[]>("/stock-updates"), [chosen, setChosen] = useState<number | null>(null);
  return (
    <>
      <AppHead title="Weekly count" />
      <Loaded from={shelf} rows={10}>{({ rows, pharmacies }) => {
        const p = pharmacies.find((x) => x.id === chosen) ?? pharmacies[0];
        if (!p) return <div className="panel"><Notice title="No pharmacy to count">Add a pharmacy first.</Notice></div>;
        return (
          <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
            <CountSheet key={p.id} pharmacy={p} rows={rows.filter((i) => i.pharmacy_id === p.id).sort((a, b) => a.medicine.name.localeCompare(b.medicine.name))}
              picker={pharmacies.length > 1 && <label className="flex items-center gap-3"><span className="font-medium">Pharmacy</span><select className="field field-sm" value={p.id} onChange={(e) => setChosen(Number(e.target.value))}>{pharmacies.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>} />
            <section className="panel"><h2 className="h-panel border-b border-rule px-5 py-4">Past counts</h2><Loaded from={history}>{(all) => { const mine = all.filter((u) => u.pharmacy_id === p.id).slice(0, 8); return mine.length ? <ul className="divide-y divide-rule">{mine.map((u) => (
              <li key={u.id} className="px-5 py-3"><p className="flex justify-between gap-4"><span className="font-medium">{dateTime(u.created_at)}</span><span className="tab">{count(u.total_units)} units</span></p><p className="text-sm text-muted">{u.author}{u.changes.length > 0 && `, ${plural(u.changes.length, "change")}`}</p>{u.note && <p className="mt-1 text-sm">{u.note}</p>}
                {u.changes.length > 0 && <details className="mt-1 text-sm"><summary className="w-fit text-accent">Show changes</summary><ul className="mt-1 space-y-0.5">{u.changes.map((c) => <li key={c.medicine} className="flex justify-between gap-4"><span>{c.medicine}</span><span className="num whitespace-nowrap">{c.before} to {c.after}</span></li>)}</ul></details>}</li>
            ))}</ul> : <p className="px-5 py-8 text-center text-ink-2">No counts yet</p>; }}</Loaded></section>
          </div>
        );
      }}</Loaded>
    </>
  );
}

function CountSheet({ pharmacy, rows, picker }: { pharmacy: Pharmacy; rows: Row[]; picker: ReactNode }) {
  const toast = useToast(), [typed, setTyped] = useState<Record<number, string>>({}), [note, setNote] = useState(""), [error, setError] = useState(""), [busy, setBusy] = useState(false);
  const value = (i: Row) => typed[i.id] ?? String(i.quantity), bad = (i: Row) => !/^\d{1,6}$/.test(value(i).trim()) || Number(value(i)) > 100_000;
  const changed = rows.filter((i) => bad(i) || Number(value(i)) !== i.quantity).length, invalid = rows.filter(bad);
  async function submit() {
    if (invalid[0]) { setError("Enter a whole number, 0 or more, on the highlighted lines"); document.getElementById(`count-${invalid[0].id}`)?.focus(); return; }
    setBusy(true); setError("");
    try {
      await api("POST", "/stock-updates", { pharmacy_id: pharmacy.id, note, lines: rows.map((i) => ({ inventory_id: i.id, quantity: Number(value(i)) })) });
      setTyped({}); setNote(""); toast(`Count saved for ${pharmacy.name}`);
    } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }
  return (
    <section className="panel min-w-0" aria-label={`Count sheet for ${pharmacy.name}`}>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rule px-5 py-4">{picker || <h2 className="h-panel">{pharmacy.name}</h2>}<p className="text-ink-2">Last count: {since(pharmacy.last_inventory_update).toLowerCase()}</p></div>
      {rows.length === 0 ? <Notice title="Nothing to count">Add stock in Inventory first.</Notice> : (
        <>
          <table className="table"><thead><tr><th scope="col">Medicine</th><th scope="col" className="right">Recorded</th><th scope="col" className="right">Counted</th></tr></thead>
            <tbody>{rows.map((i) => { const diff = bad(i) ? 0 : Number(value(i)) - i.quantity; return (
              <tr key={i.id} className={diff || bad(i) ? "bg-accent-soft" : ""}><td><label htmlFor={`count-${i.id}`} className="font-medium">{i.medicine.name}</label><p className="num text-sm text-muted">{i.batch_no}</p></td><td className="right num">{count(i.quantity)}</td>
                <td className="right"><span className="inline-flex items-center gap-3"><span className="num text-sm text-ink-2" aria-hidden>{diff ? (diff > 0 ? `+${diff}` : diff) : ""}</span><input id={`count-${i.id}`} inputMode="numeric" autoComplete="off" className="field field-sm num" style={{ width: "5rem", textAlign: "right" }} value={value(i)} aria-invalid={bad(i)} onFocus={(e) => e.target.select()} onChange={(e) => setTyped({ ...typed, [i.id]: e.target.value })} /></span></td></tr>
            ); })}</tbody></table>
          <div className="sticky bottom-0 space-y-3 rounded-b-[14px] border-t border-rule bg-paper px-5 py-4">
            {error && <p role="alert" className="text-out">{error}</p>}
            <div className="flex flex-wrap items-center gap-3"><input aria-label="Note (optional)" placeholder="Note (optional)" maxLength={300} className="field field-sm min-w-40 flex-1" value={note} onChange={(e) => setNote(e.target.value)} /><p className="tab text-ink-2" aria-live="polite">{changed ? `${changed} changed` : "No changes"}</p><button className="btn btn-primary btn-sm" disabled={busy} onClick={submit}>{busy ? "Saving" : "Submit count"}</button></div>
          </div>
        </>
      )}
    </section>
  );
}
