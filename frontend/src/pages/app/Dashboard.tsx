import { Bell, Building2, ClipboardCheck, FileBadge2, FileText, LayoutGrid, LogOut, Mail, Menu, Package, Pill, QrCode, ScrollText, Settings as Cog, Stethoscope, Users, X, type LucideIcon } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, NavLink, Navigate, Route, Routes, useLocation } from "react-router";
import { DemoBanner, Logo, useRouteFocus } from "../../components/PublicLayout";
import { Mark, Skeleton } from "../../components/ui";
import { useApi } from "../../lib/api";
import { can, ROLE_NAMES, useAuth, type Permission } from "../../lib/auth";
import { useTitle } from "../../lib/format";
import type { Alert, User } from "../../lib/types";
import { Audit, Messages, Settings, Team } from "./Admin";
import { Inventory, WeeklyCount } from "./Inventory";
import { Overview, Reports } from "./Overview";
import { Licences, MedicinesAdmin, PharmaciesAdmin, Pharmacists, QrCodes } from "./Records";

const GROUPS: { title: string; items: [string, string, LucideIcon, Permission][] }[] = [
  { title: "Shelf", items: [["", "Overview", LayoutGrid, "dashboard"], ["inventory", "Inventory", Package, "dashboard"], ["weekly-count", "Weekly count", ClipboardCheck, "dashboard"], ["medicines", "Medicines", Pill, "dashboard"]] },
  { title: "Pharmacy", items: [["pharmacies", "Pharmacies", Building2, "dashboard"], ["pharmacists", "Pharmacists", Stethoscope, "dashboard"], ["licences", "Licences", FileBadge2, "dashboard"], ["qr-codes", "QR codes", QrCode, "dashboard"]] },
  { title: "Records", items: [["reports", "Reports", FileText, "dashboard"], ["audit-log", "Audit log", ScrollText, "audit"], ["team", "Team", Users, "team"], ["messages", "Messages", Mail, "messages"], ["settings", "Settings", Cog, "dashboard"]] },
];

const ALERT_LINK: Record<Alert["kind"], string> = { count: "/app/weekly-count", licence: "/app/licences", expired: "/app/inventory?status=expired", out: "/app/inventory?status=out", expiring: "/app/reports", low: "/app/inventory?status=low" };
export function AlertList({ alerts, limit, onPick }: { alerts: Alert[]; limit: number; onPick?: () => void }) {
  if (!alerts.length) return <p className="px-5 py-8 text-center text-ink-2">Nothing needs attention</p>;
  return <ul className="divide-y divide-rule">{alerts.slice(0, limit).map((a) => <li key={a.key}><Link to={ALERT_LINK[a.kind]} onClick={onPick} className="block px-5 py-3 -outline-offset-2 hover:bg-paper-2"><p className={`font-medium ${a.kind === "out" || a.kind === "expired" ? "text-out" : ""}`}>{a.title}</p><p className="text-sm text-muted">{a.detail}</p></Link></li>)}</ul>;
}

function Alerts() {
  const { data = [] } = useApi<Alert[]>("/alerts"), [open, setOpen] = useState(false), box = useRef<HTMLDivElement>(null), button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const outside = (e: Event) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); button.current?.focus(); } };
    document.addEventListener("pointerdown", outside); document.addEventListener("focusin", outside); document.addEventListener("keydown", key);
    return () => { document.removeEventListener("pointerdown", outside); document.removeEventListener("focusin", outside); document.removeEventListener("keydown", key); };
  }, [open]);
  return (
    <div ref={box} className="relative">
      <button ref={button} className="icon-btn" aria-expanded={open} aria-label={`Alerts, ${data.length} open`} onClick={() => setOpen(!open)}><Bell size={20} aria-hidden />{data.length > 0 && <span aria-hidden className="tab absolute -right-1 -top-1 min-w-5 rounded-full bg-out px-1 text-center text-xs font-medium leading-5 text-accent-ink">{data.length > 99 ? "99+" : data.length}</span>}</button>
      {open && <div className="panel absolute right-0 top-11 z-40 max-h-[70dvh] w-80 max-w-[calc(100vw-2.5rem)] overflow-y-auto shadow-label"><p className="h-panel border-b border-rule px-5 py-3">Needs attention</p><AlertList alerts={data} limit={12} onPick={() => setOpen(false)} />{data.length > 12 && <p className="border-t border-rule px-5 py-3 text-sm text-muted">{data.length - 12} more in Inventory and Reports</p>}</div>}
    </div>
  );
}

function SideNav({ user, onPick }: { user: User; onPick?: () => void }) {
  return (
    <nav aria-label="Dashboard" className="flex-1 overflow-y-auto px-3 pb-4">
      {GROUPS.map((g) => {
        const items = g.items.filter(([, , , need]) => can(user, need));
        return items.length > 0 && <div key={g.title} className="mt-6 first:mt-2"><p className="mb-2 px-3 text-sm text-on-navy-2">{g.title}</p><ul className="space-y-0.5">{items.map(([to, label, Icon]) => (
          <li key={label}><NavLink to={`/app/${to}`} end={!to} onClick={onPick} className={({ isActive }) => `flex h-9 items-center gap-3 rounded-lg px-3 ${isActive ? "bg-navy-2 font-medium text-on-navy" : "text-on-navy-2 hover:text-on-navy"}`}>{({ isActive }) => <><Icon size={18} strokeWidth={1.75} aria-hidden className={isActive ? "text-mint" : ""} />{label}</>}</NavLink></li>
        ))}</ul></div>;
      })}
    </nav>
  );
}

export function AppHead({ title, children }: { title: string; children?: ReactNode }) {
  useTitle(title);
  return <div className="mb-6 flex min-h-11 flex-wrap items-center justify-between gap-4"><h1 className="h-app">{title}</h1>{children && <div className="flex flex-wrap items-center gap-2">{children}</div>}</div>;
}

export default function Dashboard() {
  const { user, ready, signOut } = useAuth(), { pathname } = useLocation(), main = useRouteFocus(), drawer = useRef<HTMLDialogElement>(null);
  if (!ready) return <Skeleton rows={8} />;
  if (!user) return <Navigate to="/login" replace state={{ from: pathname }} />;
  if (!can(user, "dashboard")) return <Navigate to="/account" replace />;
  const guard = (need: Permission, page: ReactNode) => (can(user, need) ? page : <Navigate to="/app" replace />);
  const person = <div className="flex items-center gap-3 border-t border-navy-2 p-4"><Mark name={user.name} id={user.id} size={36} round /><div className="min-w-0 flex-1"><p className="truncate font-medium text-on-navy">{user.name}</p><p className="truncate text-sm text-on-navy-2">{ROLE_NAMES[user.role]}</p></div><button className="grid size-9 flex-none place-items-center rounded-lg hover:bg-navy-2" aria-label="Sign out" onClick={signOut}><LogOut size={18} aria-hidden /></button></div>;
  return (
    <div className="min-h-dvh bg-paper-2 lg:pl-64">
      <a href="#main" className="btn btn-primary fixed left-4 top-4 z-50 -translate-y-24 focus:translate-y-0">Skip to content</a>
      <aside className="on-navy no-print fixed inset-y-0 left-0 z-30 hidden w-64 flex-col bg-navy text-on-navy-2 lg:flex"><Link to="/" aria-label="MediConnect public site" className="m-4 self-start rounded-md p-1 text-on-navy"><Logo onNavy /></Link><SideNav user={user} />{person}</aside>
      <dialog ref={drawer} aria-label="Menu" className="drawer on-navy w-72 max-w-[85vw] bg-navy text-on-navy-2" onClick={(e) => { if (e.target === drawer.current) drawer.current.close(); }}>
        <div className="flex h-full flex-col"><div className="flex items-center justify-between p-4 text-on-navy"><Logo onNavy /><button className="grid size-11 place-items-center rounded-lg" aria-label="Close menu" onClick={() => drawer.current?.close()}><X size={20} aria-hidden /></button></div><SideNav user={user} onPick={() => drawer.current?.close()} />{person}</div>
      </dialog>
      <DemoBanner />
      <header className="no-print sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-rule bg-paper px-5 md:px-8">
        <button className="icon-btn lg:hidden" aria-label="Open menu" onClick={() => drawer.current?.showModal()}><Menu size={20} aria-hidden /></button>
        <Scope user={user} />
        <div className="ml-auto flex items-center gap-4"><Link to="/" className="link hidden sm:block">Public site</Link><Alerts /></div>
      </header>
      <main id="main" ref={main} tabIndex={-1} className="mx-auto max-w-[88rem] px-5 py-7 outline-none md:px-8">
        <Routes>
          <Route index element={<Overview />} />
          <Route path="inventory" element={<Inventory />} />
          <Route path="weekly-count" element={<WeeklyCount />} />
          <Route path="medicines" element={<MedicinesAdmin />} />
          <Route path="pharmacies" element={<PharmaciesAdmin />} />
          <Route path="pharmacists" element={<Pharmacists />} />
          <Route path="licences" element={<Licences />} />
          <Route path="qr-codes" element={<QrCodes />} />
          <Route path="reports" element={<Reports />} />
          <Route path="audit-log" element={guard("audit", <Audit />)} />
          <Route path="team" element={guard("team", <Team />)} />
          <Route path="messages" element={guard("messages", <Messages />)} />
          <Route path="settings" element={<Settings />} />
          <Route path="*" element={<Navigate to="/app" replace />} />
        </Routes>
      </main>
    </div>
  );
}

function Scope({ user }: { user: User }) {
  const { data } = useApi<{ id: number; name: string }[]>("/pharmacies");
  return <p className="truncate font-medium">{user.role === "super_admin" ? "All pharmacies" : data?.[0]?.name}</p>;
}
