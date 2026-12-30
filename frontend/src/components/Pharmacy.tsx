import { FileBadge2 } from "lucide-react";
import QRCode from "qrcode";
import { useMemo } from "react";
import { date, daysUntil, profileUrl, since } from "../lib/format";
import type { Pharmacist, Pharmacy } from "../lib/types";
import { Mark } from "./ui";

export function Qr({ value, label, size = 160 }: { value: string; label: string; size?: number }) {
  const { path, n } = useMemo(() => {
    const { modules } = QRCode.create(value, { errorCorrectionLevel: "M" });
    let d = "";
    for (let y = 0; y < modules.size; y++) for (let x = 0; x < modules.size; x++) if (modules.get(y, x)) d += `M${x} ${y}h1v1h-1z`;
    return { path: d, n: modules.size };
  }, [value]);
  // Four clear modules on every side, which scanners need
  return <svg role="img" aria-label={label} viewBox={`-4 -4 ${n + 8} ${n + 8}`} width={size} height={size} shapeRendering="crispEdges" className="h-auto max-w-full rounded-md bg-paper"><path d={path} fill="var(--color-qr)" /></svg>;
}

/** The printed shelf label: who the pharmacy is, its demo licence, and the code that opens its profile. */
export function PharmacyLabel({ pharmacy: p }: { pharmacy: Pharmacy }) {
  const lead = p.pharmacists.find((x) => x.is_lead) ?? p.pharmacists[0];
  return (
    <article aria-label={`Label for ${p.name}`} className="w-full max-w-sm rounded-[14px] border border-rule bg-paper shadow-label">
      <header className="flex items-center gap-3 px-6 pt-6">
        <Mark name={p.name} id={p.id} size={44} />
        <div><p className="font-display text-lg font-bold leading-tight">{p.name}</p><p className="text-ink-2">{p.city}</p></div>
      </header>
      <div className="grid place-items-center py-4"><Qr value={profileUrl(p.slug)} label={`QR code that opens the ${p.name} profile`} size={208} /></div>
      <dl className="grid gap-1 border-t border-dashed border-field px-6 py-4 font-mono text-sm">
        <div className="flex justify-between gap-4"><dt className="font-sans text-muted">Licence</dt><dd>{p.licence_no}</dd></div>
        <div className="flex justify-between gap-4"><dt className="font-sans text-muted">Pharmacist</dt><dd className="text-right">{lead?.name ?? "Not added"}</dd></div>
        <div className="flex justify-between gap-4"><dt className="font-sans text-muted">Counted</dt><dd>{since(p.last_inventory_update)}</dd></div>
      </dl>
      <p className="rounded-b-[13px] bg-low-soft px-6 py-2.5 text-center text-sm font-medium text-low">Demo data, not a real pharmacy</p>
    </article>
  );
}

export function LicencePanel({ pharmacy: p }: { pharmacy: Pharmacy }) {
  const left = daysUntil(p.licence_valid_until);
  return (
    <section aria-label="Demo licence" className="panel p-6">
      <h2 className="h-panel flex items-center gap-2"><FileBadge2 size={18} aria-hidden className="text-accent" />Demo drug licence</h2>
      <dl className="mt-4 grid gap-4 sm:grid-cols-2">
        <div><dt className="text-sm text-muted">Licence number</dt><dd className="num break-words">{p.licence_no}</dd></div>
        <div><dt className="text-sm text-muted">Licence holder</dt><dd>{p.licence_holder}</dd></div>
        <div><dt className="text-sm text-muted">Valid until</dt><dd>{date(p.licence_valid_until)}</dd></div>
        <div><dt className="text-sm text-muted">State</dt><dd className={left <= 60 ? "font-medium text-low" : ""}>{left < 0 ? "Lapsed" : left <= 60 ? `Ends in ${left} days` : "Current"}</dd></div>
      </dl>
      <p className="mt-4 rounded-lg bg-low-soft px-3 py-2 text-sm text-low">This number is made up. No government authority issued it.</p>
    </section>
  );
}

export function PharmacistRow({ person }: { person: Pharmacist }) {
  return (
    <div className="flex items-center gap-4">
      <Mark name={person.name} id={person.id} size={52} round />
      <div className="min-w-0">
        <p className="font-semibold">{person.name}{person.is_lead && <span className="font-normal text-muted">, lead pharmacist</span>}</p>
        <p className="text-sm text-ink-2">{person.qualification}, {person.shift.toLowerCase()} shift</p>
        <p className="num text-ink-2">{person.registration_no}</p>
      </div>
    </div>
  );
}
