import { CalendarX2, Check, CircleX, TriangleAlert, X, type LucideIcon } from "lucide-react";
import { createContext, useCallback, useContext, useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import { ApiError } from "../lib/api";
import type { Status } from "../lib/types";

export const STATUS: Record<Status, { label: string; icon: LucideIcon; chip: string; mark: string }> = {
  in: { label: "In stock", icon: Check, chip: "bg-accent-soft text-accent-deep", mark: "bg-accent" },
  low: { label: "Low stock", icon: TriangleAlert, chip: "bg-low-soft text-low", mark: "bg-low-mark" },
  out: { label: "Out of stock", icon: CircleX, chip: "bg-out-soft text-out", mark: "bg-out-mark" },
  expired: { label: "Expired", icon: CalendarX2, chip: "bg-paper-3 text-ink-2", mark: "bg-expired-mark" },
};

export function StatusChip({ status }: { status: Status }) {
  const { label, icon: Icon, chip } = STATUS[status];
  return <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-2 py-0.5 text-sm font-medium ${chip}`}><Icon size={14} aria-hidden />{label}</span>;
}

/** A bar of what is on the shelf, with a notch where reordering starts. */
export function StockMeter({ quantity, status, reorder, full = 190 }: { quantity: number; status: Status; reorder?: number; full?: number }) {
  return (
    <span className="relative block h-1.5 w-full overflow-hidden rounded-full bg-paper-3" aria-hidden>
      <span className={`absolute inset-0 origin-left rounded-full ${STATUS[status].mark}`} style={{ transform: `scaleX(${Math.min(1, quantity / full)})` }} />
      {reorder !== undefined && <span className="absolute inset-y-0 w-0.5 bg-ink" style={{ left: `${Math.min(100, (reorder / full) * 100)}%` }} />}
    </span>
  );
}

const TINTS = ["bg-tint-1", "bg-tint-2", "bg-tint-3", "bg-tint-4", "bg-tint-5"];
const initials = (name: string) => name.replace(/([a-z])([A-Z])/g, "$1 $2").split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase();

export function Mark({ name, id, size = 40, round = false }: { name: string; id: number; size?: number; round?: boolean }) {
  return (
    <span aria-hidden className={`inline-grid flex-none place-items-center font-display font-bold text-ink ${TINTS[id % TINTS.length]} ${round ? "rounded-full" : "rounded-[22%]"}`}
      style={{ width: size, height: size, fontSize: size * 0.38 }}>{initials(name)}</span>
  );
}

export function Skeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div role="status" className="space-y-3 p-4">
      <span className="sr-only">Loading</span>
      {Array.from({ length: rows }, (_, i) => <div key={i} className="skeleton h-9" />)}
    </div>
  );
}

export function Notice({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="px-6 py-12 text-center">
      <p className="text-lg font-semibold">{title}</p>
      {children && <p className="mx-auto mt-1 max-w-[46ch] text-ink-2">{children}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function LoadError({ error, retry }: { error: ApiError; retry: () => void }) {
  return <div role="alert"><Notice title="This did not load" action={<button className="btn btn-plain" onClick={retry}>Try again</button>}>{error.message}</Notice></div>;
}

/** Renders children once the data is in, and the loading or error state until then. */
export function Loaded<T>({ from, children, rows }: { from: { data?: T; error?: ApiError; reload: () => void }; children: (data: T) => ReactNode; rows?: number }) {
  if (from.data !== undefined) return <>{children(from.data)}</>;
  return from.error ? <LoadError error={from.error} retry={from.reload} /> : <Skeleton rows={rows} />;
}

export function Dialog({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null), heading = useId();
  useEffect(() => { if (!ref.current?.open) ref.current?.showModal(); }, []);
  return (
    <dialog ref={ref} aria-labelledby={heading} onClose={onClose} className={`max-h-[90dvh] w-[calc(100%-2rem)] ${wide ? "max-w-2xl" : "max-w-md"}`}>
      <div className="flex items-center justify-between gap-4 border-b border-rule px-6 py-4">
        <h2 id={heading} className="h-panel">{title}</h2>
        <button type="button" className="icon-btn" aria-label="Close" onClick={() => ref.current?.close()}><X size={18} aria-hidden /></button>
      </div>
      <div className="p-6">{children}</div>
    </dialog>
  );
}

export function Confirm({ title, children, action, onConfirm, onClose }: { title: string; children: ReactNode; action: string; onConfirm: () => Promise<unknown>; onClose: () => void }) {
  const [error, setError] = useState(""), [busy, setBusy] = useState(false);
  async function go() {
    setBusy(true);
    try { await onConfirm(); onClose(); } catch (e) { setError((e as Error).message); setBusy(false); }
  }
  return (
    <Dialog title={title} onClose={onClose}>
      <p className="text-ink-2">{children}</p>
      {error && <p role="alert" className="mt-4 rounded-lg bg-out-soft px-3 py-2 text-out">{error}</p>}
      <div className="mt-6 flex justify-end gap-3">
        <button className="btn btn-plain btn-sm" onClick={onClose}>Keep it</button>
        <button className="btn btn-danger btn-sm" disabled={busy} onClick={go}>{action}</button>
      </div>
    </Dialog>
  );
}

export interface FieldSpec {
  name: string; label: string; type?: "text" | "email" | "password" | "number" | "date" | "select" | "textarea" | "checkbox";
  options?: { value: string | number; label: string }[]; hint?: string; optional?: boolean; min?: number; max?: number; step?: string;
  minLength?: number; maxLength?: number; pattern?: string; patternHint?: string; disabled?: boolean; full?: boolean; autoComplete?: string; list?: string[];
}
type Values = Record<string, string | number | boolean | null | undefined>;

function problem(f: FieldSpec, raw: string): string {
  const v = f.type === "password" ? raw : raw.trim();
  if (!v) return f.optional ? "" : f.type === "select" ? "Choose one" : f.type === "date" ? "Choose a date" : "Fill this in";
  if (f.type === "email" && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v)) return "Enter an email address, like name@example.com";
  if (f.type === "number") {
    const n = Number(v);
    if (Number.isNaN(n) || (!f.step && !Number.isInteger(n))) return "Enter a whole number";
    if (f.min !== undefined && n < f.min) return `Enter ${f.min} or more`;
    if (f.max !== undefined && n > f.max) return `Enter ${f.max} or less`;
  }
  const min = f.minLength ?? (f.type && !["text", "textarea"].includes(f.type) ? 0 : 2);
  if (v.length < min) return `Use at least ${min} characters`;
  if (f.pattern && !new RegExp(`^(?:${f.pattern})$`, "i").test(v)) return f.patternHint ?? "Check this value";
  return "";
}

/** One form for every record: labels, validation, server errors beside their field, and a busy state. */
export function RecordForm({ fields, values = {}, submit, onSubmit, onCancel, columns = true }: {
  fields: FieldSpec[]; values?: Values; submit: string; onSubmit: (values: Record<string, unknown>) => Promise<unknown>; onCancel?: () => void; columns?: boolean;
}) {
  const [errors, setErrors] = useState<Record<string, string>>({}), [message, setMessage] = useState(""), [busy, setBusy] = useState(false);
  const base = useId(), form = useRef<HTMLFormElement>(null);

  async function send(e: FormEvent) {
    e.preventDefault();
    const data = new FormData(form.current!), out: Record<string, unknown> = {}, found: Record<string, string> = {};
    for (const f of fields) {
      if (f.type === "checkbox") { out[f.name] = f.disabled ? values[f.name] : data.has(f.name); continue; }
      if (f.disabled) { out[f.name] = values[f.name]; continue; }
      const raw = String(data.get(f.name) ?? ""), bad = problem(f, raw);
      if (bad) found[f.name] = bad;
      out[f.name] = f.type === "number" || (f.type === "select" && typeof f.options?.[0]?.value === "number") ? (raw ? Number(raw) : null) : f.type === "password" ? raw : raw.trim();
    }
    setErrors(found); setMessage("");
    const focusFirst = (bad: Record<string, string>) => { const f = fields.find((x) => bad[x.name]); if (f) document.getElementById(`${base}-${f.name}`)?.focus(); };
    if (Object.keys(found).length) return focusFirst(found);
    setBusy(true);
    try { await onSubmit(out); } catch (err) {
      const e2 = err as ApiError;
      setErrors(e2.fields ?? {}); setMessage(e2.message); focusFirst(e2.fields ?? {});
    } finally { setBusy(false); }
  }

  return (
    <form ref={form} noValidate onSubmit={send}>
      <div className={`grid gap-x-5 gap-y-4 ${columns ? "sm:grid-cols-2" : ""}`}>
        {fields.map((f) => {
          const id = `${base}-${f.name}`, error = errors[f.name], described = [f.hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(" ") || undefined;
          const shared = { id, name: f.name, disabled: f.disabled, className: "field", "aria-invalid": !!error, "aria-describedby": described, "aria-required": !f.optional } as const;
          const initial = values[f.name] ?? "";
          if (f.type === "checkbox") return (
            <label key={f.name} className="flex min-h-11 items-center gap-3 sm:col-span-2">
              <input id={id} name={f.name} type="checkbox" disabled={f.disabled} defaultChecked={!!values[f.name]} className="size-5 accent-accent" />{f.label}
            </label>
          );
          return (
            <div key={f.name} className={f.full || f.type === "textarea" ? "sm:col-span-2" : ""}>
              <label htmlFor={id} className="mb-1.5 block font-medium">{f.label}{f.optional && <span className="font-normal text-muted"> (optional)</span>}</label>
              {f.type === "select" ? (
                <select {...shared} defaultValue={String(initial)}>
                  <option value="">Choose</option>
                  {f.options?.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
              ) : f.type === "textarea" ? <textarea {...shared} rows={4} maxLength={f.maxLength} defaultValue={String(initial)} />
                : <input {...shared} type={f.type === "number" ? "text" : f.type ?? "text"} inputMode={f.type === "number" ? (f.step ? "decimal" : "numeric") : undefined}
                    maxLength={f.maxLength ?? 240} autoComplete={f.autoComplete ?? "off"} defaultValue={String(initial)} list={f.list && `${id}-list`} />}
              {f.list && <datalist id={`${id}-list`}>{f.list.map((o) => <option key={o} value={o} />)}</datalist>}
              {f.hint && <p id={`${id}-hint`} className="mt-1.5 text-sm text-muted">{f.hint}</p>}
              {error && <p id={`${id}-error`} className="mt-1.5 text-sm font-medium text-out">{error}</p>}
            </div>
          );
        })}
      </div>
      {message && <p role="alert" className="mt-5 rounded-lg bg-out-soft px-3 py-2 text-out">{message}</p>}
      <div className={`mt-6 flex gap-3 ${onCancel ? "justify-end" : ""}`}>
        {onCancel && <button type="button" className="btn btn-plain" onClick={onCancel}>Cancel</button>}
        <button className="btn btn-primary" disabled={busy}>{busy ? "Working" : submit}</button>
      </div>
    </form>
  );
}

const ToastContext = createContext<(message: string) => void>(() => undefined);
export const useToast = () => useContext(ToastContext);
export function ToastProvider({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState(""), timer = useRef<number>(undefined);
  const show = useCallback((m: string) => { clearTimeout(timer.current); setMessage(m); timer.current = window.setTimeout(() => setMessage(""), 5000); }, []);
  return (
    <ToastContext.Provider value={show}>
      {children}
      <div role="status" className="no-print pointer-events-none fixed inset-x-4 bottom-4 z-50 flex justify-center">
        {message && <p className="on-navy flex items-center gap-2 rounded-[10px] bg-navy px-4 py-3 text-on-navy" style={{ animation: "rise 200ms var(--ease-out)" }}><Check size={18} aria-hidden />{message}</p>}
      </div>
    </ToastContext.Provider>
  );
}
