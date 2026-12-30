import { Copy, Download, ExternalLink, Pencil, Plus, Printer, Trash2 } from "lucide-react";
import QRCode from "qrcode";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router";
import { DataTable } from "../../components/DataTable";
import { LicencePanel, PharmacyLabel } from "../../components/Pharmacy";
import { Confirm, Dialog, Loaded, Mark, Notice, RecordForm, useToast, type FieldSpec } from "../../components/ui";
import { api, useApi } from "../../lib/api";
import { can, useAuth } from "../../lib/auth";
import { date, daysUntil, download, money, profileUrl, since } from "../../lib/format";
import type { Medicine, Pharmacist, Pharmacy } from "../../lib/types";
import { AppHead } from "./Dashboard";

const LICENCE = new Set(["licence_no", "licence_holder", "licence_valid_until"]);
const PHARMACY_FIELDS: FieldSpec[] = [
  { name: "name", label: "Pharmacy name", maxLength: 120 }, { name: "city", label: "City", maxLength: 60 },
  { name: "address", label: "Address", full: true, minLength: 5 }, { name: "phone", label: "Phone", minLength: 5, maxLength: 30 }, { name: "email", label: "Email", type: "email", maxLength: 160 },
  { name: "hours", label: "Opening hours", maxLength: 80, full: true }, { name: "about", label: "About", type: "textarea", optional: true, maxLength: 400, minLength: 0 },
  { name: "licence_no", label: "Demo licence number", pattern: "DEMO-DL-[A-Z0-9-]+", patternHint: "Start with DEMO-DL-, so it cannot pass for a real one", hint: "Must start with DEMO-DL-", maxLength: 40 },
  { name: "licence_holder", label: "Licence holder (fictional)", maxLength: 120 }, { name: "licence_valid_until", label: "Valid until", type: "date" },
];

function PharmacyForm({ pharmacy, close }: { pharmacy: Pharmacy | null; close: () => void }) {
  const { user } = useAuth(), toast = useToast(), licence = can(user, "editLicence");
  return (
    <Dialog title={pharmacy ? `Edit ${pharmacy.name}` : "Add a pharmacy"} wide onClose={close}>
      {!pharmacy && <p className="mb-5 text-ink-2">Use made-up details only. This is a demonstration.</p>}
      <RecordForm submit={pharmacy ? "Save changes" : "Add pharmacy"} onCancel={close} values={{ ...pharmacy, pharmacists: undefined }}
        fields={PHARMACY_FIELDS.map((f) => ({ ...f, disabled: !licence && LICENCE.has(f.name), ...(f.name === "licence_no" && !licence && { hint: "Only a super admin can change licence details" }) }))}
        onSubmit={async (v) => { await api(pharmacy ? "PUT" : "POST", pharmacy ? `/pharmacies/${pharmacy.id}` : "/pharmacies", v); close(); toast(pharmacy ? "Pharmacy saved" : `${v.name} added`); }} />
    </Dialog>
  );
}

export function PharmaciesAdmin() {
  const { user } = useAuth(), list = useApi<Pharmacy[]>("/pharmacies"), toast = useToast();
  const [form, setForm] = useState<Pharmacy | "new" | null>(null), [removing, setRemoving] = useState<Pharmacy | null>(null);
  return (
    <>
      <AppHead title="Pharmacies">{can(user, "addPharmacy") && <button className="btn btn-primary btn-sm" onClick={() => setForm("new")}><Plus size={16} aria-hidden />Add pharmacy</button>}</AppHead>
      <Loaded from={list}>{(rows) => <DataTable name="pharmacies" rows={rows} empty={<Notice title="No pharmacies yet">Add the first one to give it a public page.</Notice>} search={rows.length > 1 ? (p) => `${p.name} ${p.city} ${p.address} ${p.licence_no}` : undefined}
        columns={[
          { key: "name", label: "Pharmacy", sort: (p) => p.name, cell: (p) => <div className="flex items-center gap-3"><Mark name={p.name} id={p.id} size={36} /><div><p className="font-medium">{p.name}</p><p className="text-sm text-muted">{p.city}</p></div></div> },
          { key: "licence", label: "Demo licence", cell: (p) => <span className="num whitespace-nowrap">{p.licence_no}</span> },
          { key: "people", label: "Pharmacists", right: true, sort: (p) => p.pharmacists.length, cell: (p) => <span className="tab">{p.pharmacists.length}</span> },
          { key: "count", label: "Last count", sort: (p) => p.last_inventory_update ?? "", cell: (p) => since(p.last_inventory_update) },
          { key: "act", label: "", right: true, cell: (p) => <span className="inline-flex gap-2"><Link className="icon-btn" to={`/pharmacies/${p.slug}`} aria-label={`Open the ${p.name} public page`}><ExternalLink size={16} aria-hidden /></Link>{can(user, "editPharmacy") && <button className="icon-btn" aria-label={`Edit ${p.name}`} onClick={() => setForm(p)}><Pencil size={16} aria-hidden /></button>}{can(user, "addPharmacy") && <button className="icon-btn" aria-label={`Delete ${p.name}`} onClick={() => setRemoving(p)}><Trash2 size={16} aria-hidden /></button>}</span> },
        ]} />}</Loaded>
      {form && <PharmacyForm pharmacy={form === "new" ? null : form} close={() => setForm(null)} />}
      {removing && <Confirm title={`Delete ${removing.name}?`} action="Delete pharmacy" onClose={() => setRemoving(null)} onConfirm={async () => { await api("DELETE", `/pharmacies/${removing.id}`); toast(`${removing.name} deleted`); }}>Its public page, pharmacists, stock and counts are removed, its team is signed out, and printed QR codes stop working. This cannot be undone.</Confirm>}
    </>
  );
}

export function Pharmacists() {
  const { user } = useAuth(), people = useApi<Pharmacist[]>("/pharmacists"), pharmacies = useApi<Pharmacy[]>("/pharmacies"), toast = useToast(), edit = can(user, "editPharmacists");
  const [form, setForm] = useState<Pharmacist | "new" | null>(null), [removing, setRemoving] = useState<Pharmacist | null>(null);
  const names = new Map(pharmacies.data?.map((p) => [p.id, p.name])), many = names.size > 1, current = form === "new" ? null : form;
  return (
    <>
      <AppHead title="Pharmacists">{edit && <button className="btn btn-primary btn-sm" onClick={() => setForm("new")}><Plus size={16} aria-hidden />Add pharmacist</button>}</AppHead>
      <Loaded from={people}>{(rows) => <DataTable name="pharmacists" rows={rows} empty={<Notice title="No pharmacists yet">Add one so customers can see who is on duty.</Notice>} search={(x) => `${x.name} ${x.registration_no} ${x.qualification}`}
        filters={many ? [{ key: "pharmacy", label: "Pharmacy", options: [...names].map(([v, label]) => ({ value: String(v), label })), test: (x, v) => x.pharmacy_id === Number(v) }] : []}
        columns={[
          { key: "name", label: "Pharmacist", sort: (x) => x.name, cell: (x) => <div className="flex items-center gap-3"><Mark name={x.name} id={x.id} size={36} round /><div><p className="font-medium">{x.name}</p><p className="text-sm text-muted">{x.is_lead ? "Lead pharmacist" : "Pharmacist"}</p></div></div> },
          { key: "reg", label: "Demo registration", cell: (x) => <span className="num whitespace-nowrap">{x.registration_no}</span> },
          { key: "qual", label: "Qualification", sort: (x) => x.qualification, cell: (x) => x.qualification },
          { key: "shift", label: "Shift", sort: (x) => x.shift, cell: (x) => x.shift },
          { key: "at", label: "Pharmacy", sort: (x) => names.get(x.pharmacy_id) ?? "", cell: (x) => names.get(x.pharmacy_id) },
          ...(edit ? [{ key: "act", label: "", right: true, cell: (x: Pharmacist) => <span className="inline-flex gap-2"><button className="icon-btn" aria-label={`Edit ${x.name}`} onClick={() => setForm(x)}><Pencil size={16} aria-hidden /></button><button className="icon-btn" aria-label={`Remove ${x.name}`} onClick={() => setRemoving(x)}><Trash2 size={16} aria-hidden /></button></span> }] : []),
        ]} />}</Loaded>
      {form && pharmacies.data && <Dialog title={current ? `Edit ${current.name}` : "Add a pharmacist"} wide onClose={() => setForm(null)}>
        <RecordForm submit={current ? "Save changes" : "Add pharmacist"} onCancel={() => setForm(null)} values={current ? { ...current } : { pharmacy_id: many ? "" : pharmacies.data[0]?.id }}
          onSubmit={async (v) => { await api(current ? "PUT" : "POST", current ? `/pharmacists/${current.id}` : "/pharmacists", v); setForm(null); toast(`${v.name} saved`); }}
          fields={[{ name: "name", label: "Name (fictional)", maxLength: 120 }, { name: "pharmacy_id", label: "Pharmacy", type: "select", disabled: !many, options: [...names].map(([value, label]) => ({ value, label })) },
            { name: "registration_no", label: "Demo registration number", pattern: "DEMO-RPH-[A-Z0-9-]+", patternHint: "Start with DEMO-RPH-", hint: "Must start with DEMO-RPH-", maxLength: 40 },
            { name: "qualification", label: "Qualification", list: ["B.Pharm", "D.Pharm", "M.Pharm", "Pharm.D"], maxLength: 60 },
            { name: "shift", label: "Shift", type: "select", full: true, options: ["Morning", "Evening", "Night", "Full day"].map((x) => ({ value: x, label: x })) }, { name: "is_lead", label: "Lead pharmacist, shown on the QR label", type: "checkbox" }]} /></Dialog>}
      {removing && <Confirm title={`Remove ${removing.name}?`} action="Remove pharmacist" onClose={() => setRemoving(null)} onConfirm={async () => { await api("DELETE", `/pharmacists/${removing.id}`); toast(`${removing.name} removed`); }}>They will no longer appear on the pharmacy’s public page. Any sign-in they have stays active until you switch it off in Team.</Confirm>}
    </>
  );
}

export function MedicinesAdmin() {
  const { user } = useAuth(), list = useApi<Medicine[]>("/medicines"), toast = useToast(), edit = can(user, "editMedicines");
  const [form, setForm] = useState<Medicine | "new" | null>(null), [removing, setRemoving] = useState<Medicine | null>(null), current = form === "new" ? null : form;
  return (
    <>
      <AppHead title="Medicines">{edit && <button className="btn btn-primary btn-sm" onClick={() => setForm("new")}><Plus size={16} aria-hidden />Add medicine</button>}</AppHead>
      {!edit && <p className="-mt-3 mb-5 text-ink-2">The shared catalogue. A super admin keeps it up to date.</p>}
      <Loaded from={list} rows={10}>{(rows) => { const unique = (k: "category" | "manufacturer") => [...new Set(rows.map((m) => m[k]))].sort(); return (
        <>
          <DataTable name="medicines" rows={rows} empty={<Notice title="The catalogue is empty">Add a medicine so pharmacies can stock it.</Notice>} search={(m) => `${m.name} ${m.generic_name} ${m.composition} ${m.manufacturer}`}
            filters={[{ key: "category", label: "Category", options: unique("category").map((c) => ({ value: c, label: c })), test: (m, v) => m.category === v }, { key: "rx", label: "Prescription", options: [{ value: "yes", label: "Needed" }, { value: "no", label: "Not needed" }], test: (m, v) => m.prescription_required === (v === "yes") }]}
            columns={[
              { key: "name", label: "Medicine", sort: (m) => m.name, cell: (m) => <div><p className="font-medium">{m.name}</p><p className="text-sm text-muted">{m.generic_name}</p></div> },
              { key: "composition", label: "Composition", cell: (m) => <span className="block max-w-[30ch] md:text-left">{m.composition}</span> },
              { key: "category", label: "Category", sort: (m) => m.category, cell: (m) => m.category },
              { key: "maker", label: "Manufacturer", sort: (m) => m.manufacturer, cell: (m) => m.manufacturer },
              { key: "rx", label: "Prescription", cell: (m) => (m.prescription_required ? "Needed" : "Not needed") },
              { key: "mrp", label: "MRP", right: true, sort: (m) => m.mrp, cell: (m) => <span className="tab">{money(m.mrp)}</span> },
              ...(edit ? [{ key: "act", label: "", right: true, cell: (m: Medicine) => <span className="inline-flex gap-2"><button className="icon-btn" aria-label={`Edit ${m.name}`} onClick={() => setForm(m)}><Pencil size={16} aria-hidden /></button><button className="icon-btn" aria-label={`Delete ${m.name}`} onClick={() => setRemoving(m)}><Trash2 size={16} aria-hidden /></button></span> }] : []),
            ]} />
          {form && <Dialog title={current ? `Edit ${current.name}` : "Add a medicine"} wide onClose={() => setForm(null)}><RecordForm submit={current ? "Save changes" : "Add medicine"} onCancel={() => setForm(null)} values={current ? { ...current } : {}}
            onSubmit={async (v) => { await api(current ? "PUT" : "POST", current ? `/medicines/${current.id}` : "/medicines", v); setForm(null); toast(`${v.name} saved`); }}
            fields={[{ name: "name", label: "Medicine name (fictional brand)", maxLength: 120 }, { name: "generic_name", label: "Generic name", maxLength: 120 }, { name: "composition", label: "Composition", full: true }, { name: "manufacturer", label: "Manufacturer (fictional)", list: unique("manufacturer"), maxLength: 120 }, { name: "category", label: "Category", list: unique("category"), maxLength: 60 }, { name: "form", label: "Pack", hint: "Like Tablet, strip of 10", maxLength: 80 }, { name: "mrp", label: "MRP in rupees", type: "number", step: "0.01", min: 0.01, max: 1000000 }, { name: "prescription_required", label: "Needs a prescription", type: "checkbox" }]} /></Dialog>}
          {removing && <Confirm title={`Delete ${removing.name}?`} action="Delete medicine" onClose={() => setRemoving(null)} onConfirm={async () => { await api("DELETE", `/medicines/${removing.id}`); toast(`${removing.name} deleted`); }}>It leaves the catalogue for every pharmacy. A medicine still on a shelf cannot be deleted.</Confirm>}
        </>
      ); }}</Loaded>
    </>
  );
}

export function Licences() {
  const { user } = useAuth(), list = useApi<Pharmacy[]>("/pharmacies"), [form, setForm] = useState<Pharmacy | null>(null), edit = can(user, "editLicence");
  return (
    <>
      <AppHead title="Licences" />
      <Loaded from={list}>{(rows) => rows.length === 1 && !edit ? <div className="max-w-2xl"><LicencePanel pharmacy={rows[0]} /></div> : (
        <>
          <p className="mb-5 rounded-[10px] bg-low-soft px-4 py-3 text-low">Every number below is made up for this demo. None was issued by a government authority.</p>
          <DataTable name="licences" rows={rows} empty={<Notice title="No licences yet">They are added with a pharmacy.</Notice>} search={(p) => `${p.licence_no} ${p.licence_holder} ${p.name}`} columns={[
            { key: "no", label: "Demo licence", sort: (p) => p.licence_no, cell: (p) => <span className="num whitespace-nowrap">{p.licence_no}</span> },
            { key: "at", label: "Pharmacy", sort: (p) => p.name, cell: (p) => p.name },
            { key: "holder", label: "Licence holder", sort: (p) => p.licence_holder, cell: (p) => p.licence_holder },
            { key: "until", label: "Valid until", sort: (p) => p.licence_valid_until, cell: (p) => { const n = daysUntil(p.licence_valid_until); return <div><p>{date(p.licence_valid_until)}</p>{n <= 60 && <p className="text-sm font-medium text-low">{n < 0 ? "Lapsed" : `${n} days left`}</p>}</div>; } },
            { key: "act", label: "", right: true, cell: (p) => edit && <button className="icon-btn" aria-label={`Edit the ${p.name} licence`} onClick={() => setForm(p)}><Pencil size={16} aria-hidden /></button> },
          ]} />
        </>
      )}</Loaded>
      {form && <PharmacyForm pharmacy={form} close={() => setForm(null)} />}
    </>
  );
}

export function QrCodes() {
  const list = useApi<Pharmacy[]>("/pharmacies"), toast = useToast(), [chosen, setChosen] = useState<number | null>(null), [printing, setPrinting] = useState(false);
  const p = list.data?.find((x) => x.id === chosen) ?? list.data?.[0];
  useEffect(() => {
    if (!printing) return;
    const done = () => { document.body.classList.remove("print-label"); setPrinting(false); };
    document.body.classList.add("print-label");
    window.addEventListener("afterprint", done);
    window.print();
    return () => { window.removeEventListener("afterprint", done); document.body.classList.remove("print-label"); };
  }, [printing]);
  const save = async (kind: "png" | "svg") => {
    const url = profileUrl(p!.slug), file = `${p!.slug}-demo-qr.${kind}`;
    if (kind === "svg") return download(file, await QRCode.toString(url, { type: "svg", margin: 4 }), "image/svg+xml");
    download(file, await (await fetch(await QRCode.toDataURL(url, { width: 1024, margin: 4 }))).blob());
  };
  const copy = async () => { try { await navigator.clipboard.writeText(profileUrl(p!.slug)); toast("Link copied"); } catch { toast("The browser blocked copying. Select the link instead"); } };
  return (
    <>
      <AppHead title="QR codes" />
      <Loaded from={list}>{(rows) => !p ? <div className="panel"><Notice title="No pharmacy yet">Add a pharmacy to make its label.</Notice></div> : (
        <div className="grid items-start gap-10 lg:grid-cols-[24rem_minmax(0,1fr)]">
          <PharmacyLabel pharmacy={p} />
          <div className="max-w-xl space-y-7">
            {rows.length > 1 && <label className="block"><span className="mb-1.5 block font-medium">Pharmacy</span><select className="field" value={p.id} onChange={(e) => setChosen(Number(e.target.value))}>{rows.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>}
            <div><h2 className="h-panel">Where the code goes</h2><p className="num mt-2 break-all rounded-lg border border-rule bg-paper px-4 py-3">{profileUrl(p.slug)}</p><div className="mt-3 flex flex-wrap gap-2"><button className="btn btn-plain btn-sm" onClick={copy}><Copy size={16} aria-hidden />Copy link</button><Link className="btn btn-plain btn-sm" to={`/pharmacies/${p.slug}`}><ExternalLink size={16} aria-hidden />Open page</Link></div></div>
            <div><h2 className="h-panel">Take it with you</h2><p className="mt-1 text-ink-2">Print the whole label for the door, or download the code alone.</p><div className="mt-3 flex flex-wrap gap-2"><button className="btn btn-primary btn-sm" onClick={() => setPrinting(true)}><Printer size={16} aria-hidden />Print label</button><button className="btn btn-plain btn-sm" onClick={() => save("png")}><Download size={16} aria-hidden />PNG</button><button className="btn btn-plain btn-sm" onClick={() => save("svg")}><Download size={16} aria-hidden />SVG</button></div></div>
            <p className="text-ink-2">The address stays the same if the pharmacy is renamed, so printed labels keep working.</p>
          </div>
          {printing && createPortal(<div className="print-only p-8"><PharmacyLabel pharmacy={p} /></div>, document.body)}
        </div>
      )}</Loaded>
    </>
  );
}
