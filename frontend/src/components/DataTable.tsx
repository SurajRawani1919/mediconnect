import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Search } from "lucide-react";
import type { ReactNode } from "react";
import { useSearchParams } from "react-router";
import { count } from "../lib/format";
import { Notice } from "./ui";

export interface Column<T> { key: string; label: string; cell: (row: T) => ReactNode; sort?: (row: T) => string | number; right?: boolean }
export interface Filter<T> { key: string; label: string; options: { value: string; label: string }[]; test: (row: T, value: string) => boolean }

/** Search, filters, sorting and paging, all kept in the URL so a view can be linked. */
export function DataTable<T extends { id: number }>({ name, rows, columns, search, filters = [], pageSize = 10, empty, tools }: {
  name: string; rows: T[]; columns: Column<T>[]; search?: (row: T) => string; filters?: Filter<T>[]; pageSize?: number; empty: ReactNode; tools?: ReactNode;
}) {
  const [params, setParams] = useSearchParams();
  const set = (changes: Record<string, string>) => setParams((old) => {
    const next = new URLSearchParams(old);
    if (!("page" in changes)) next.delete("page");
    for (const [k, v] of Object.entries(changes)) if (v) next.set(k, v); else next.delete(k);
    return next;
  }, { replace: true });

  const q = params.get("q") ?? "", words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const active = filters.filter((f) => params.get(f.key));
  let shown = rows.filter((r) => active.every((f) => f.test(r, params.get(f.key)!)) && (!search || words.every((w) => search(r).toLowerCase().includes(w))));
  const [sortKey, direction] = (params.get("sort") ?? "").split("."), sorter = columns.find((c) => c.key === sortKey)?.sort;
  if (sorter) shown = [...shown].sort((a, b) => {
    const x = sorter(a), y = sorter(b);
    return (typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y))) * (direction === "desc" ? -1 : 1);
  });
  const pages = Math.max(1, Math.ceil(shown.length / pageSize)), page = Math.min(pages, Math.max(1, Number(params.get("page")) || 1));
  const visible = shown.slice((page - 1) * pageSize, page * pageSize);
  const clear = () => set(Object.fromEntries([["q", ""], ...filters.map((f) => [f.key, ""])]));

  return (
    <div className="panel overflow-hidden">
      {(search || filters.length > 0 || tools) && (
        <div className="flex flex-wrap items-center gap-3 border-b border-rule p-4">
          {search && (
            <label className="relative min-w-52 flex-1 sm:max-w-xs">
              <span className="sr-only">Search {name}</span>
              <Search size={16} aria-hidden className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
              <input type="search" className="field field-sm" style={{ paddingLeft: "2.25rem" }} placeholder={`Search ${name}`} value={q} onChange={(e) => set({ q: e.target.value })} />
            </label>
          )}
          {filters.map((f) => (
            <label key={f.key} className="min-w-36 flex-1 sm:flex-none">
              <span className="sr-only">{f.label}</span>
              <select className="field field-sm" value={params.get(f.key) ?? ""} onChange={(e) => set({ [f.key]: e.target.value })}>
                <option value="">{f.label}: all</option>
                {f.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </label>
          ))}
          {tools && <div className="ml-auto flex gap-2">{tools}</div>}
        </div>
      )}
      {rows.length === 0 ? empty : shown.length === 0 ? (
        <Notice title="Nothing matches" action={<button className="btn btn-plain btn-sm" onClick={clear}>Clear search and filters</button>}>Try a shorter search or another filter.</Notice>
      ) : (
        <div className="overflow-x-auto">
          <table className="table stack">
            <caption className="sr-only">{name}</caption>
            <thead><tr>{columns.map((c) => {
              const on = sortKey === c.key && !!sorter, Arrow = direction === "desc" ? ArrowDown : ArrowUp;
              return (
                <th key={c.key} scope="col" className={c.right ? "right" : ""} aria-sort={on ? (direction === "desc" ? "descending" : "ascending") : undefined}>
                  {c.sort ? <button className="inline-flex items-center gap-1 rounded hover:text-ink" onClick={() => set({ sort: on && direction !== "desc" ? `${c.key}.desc` : `${c.key}.asc` })}>{c.label}{on && <Arrow size={14} aria-hidden />}</button>
                    : c.label || <span className="sr-only">Actions</span>}
                </th>
              );
            })}</tr></thead>
            <tbody>{visible.map((r) => <tr key={r.id}>{columns.map((c) => <td key={c.key} data-label={c.label} className={c.right ? "right" : ""}>{c.cell(r)}</td>)}</tr>)}</tbody>
          </table>
        </div>
      )}
      {shown.length > 0 && (
        <div className="flex items-center justify-between gap-4 border-t border-rule px-4 py-2 text-sm text-muted">
          <p className="tab" aria-live="polite">{count((page - 1) * pageSize + 1)} to {count(Math.min(page * pageSize, shown.length))} of {count(shown.length)}</p>
          {pages > 1 && <div className="flex items-center gap-2">
            <button className="icon-btn disabled:opacity-40" aria-label="Previous page" disabled={page === 1} onClick={() => set({ page: String(page - 1) })}><ChevronLeft size={18} aria-hidden /></button>
            <span className="tab">Page {page} of {pages}</span>
            <button className="icon-btn disabled:opacity-40" aria-label="Next page" disabled={page === pages} onClick={() => set({ page: String(page + 1) })}><ChevronRight size={18} aria-hidden /></button>
          </div>}
        </div>
      )}
    </div>
  );
}
