import { useEffect } from "react";

const rupee = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" });
const whole = new Intl.NumberFormat("en-IN");
const dateFormat = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric" });
const timeFormat = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

export const money = (n: number) => rupee.format(n);
export const count = (n: number) => whole.format(n);
/** Date-only strings are read as local days, not UTC midnight. */
export const date = (v: string) => dateFormat.format(new Date(v.length === 10 ? `${v}T00:00` : v));
export const dateTime = (v: string) => timeFormat.format(new Date(v));
export const daysUntil = (day: string) => Math.round((new Date(`${day}T00:00`).getTime() - new Date().setHours(0, 0, 0, 0)) / 86_400_000);
export const plural = (n: number, one: string, many = `${one}s`) => `${count(n)} ${n === 1 ? one : many}`;

export function since(v: string | null): string {
  if (!v) return "Not counted yet";
  const days = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(v).setHours(0, 0, 0, 0)) / 86_400_000);
  return days <= 0 ? "Today" : days === 1 ? "Yesterday" : `${days} days ago`;
}

export const profileUrl = (slug: string) => `${location.origin}${import.meta.env.BASE_URL}pharmacies/${slug}`;

export function useTitle(title?: string) {
  useEffect(() => { document.title = title ? `${title} | MediConnect` : "MediConnect, a pharmacy platform demo"; }, [title]);
}

export function download(name: string, content: Blob | string, type = "text/csv;charset=utf-8") {
  const url = URL.createObjectURL(typeof content === "string" ? new Blob([content], { type }) : content);
  Object.assign(document.createElement("a"), { href: url, download: name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Quotes every cell and defuses values a spreadsheet would run as a formula. */
export const csv = (rows: (string | number)[][]) =>
  "\uFEFF" + rows.map((r) => r.map((c) => `"${(typeof c === "string" && /^[=+\-@\t\r]/.test(c) ? `'${c}` : String(c)).replaceAll('"', '""')}"`).join(",")).join("\r\n");
