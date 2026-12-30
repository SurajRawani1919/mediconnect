import { Download, Plus } from "lucide-react";
import { useState } from "react";
import { DataTable } from "../../components/DataTable";
import { ProfileForms } from "../../components/ProfileForms";
import { Confirm, Dialog, Loaded, Mark, Notice, RecordForm, useToast } from "../../components/ui";
import { api, IS_DEMO, useApi } from "../../lib/api";
import { ROLE_NAMES, useAuth } from "../../lib/auth";
import { csv, dateTime, download } from "../../lib/format";
import type { AuditEntry, Message, Pharmacy, Role, User } from "../../lib/types";
import { AppHead } from "./Dashboard";

const sentence = (s: string) => s[0].toUpperCase() + s.slice(1);
const roleName = (r: string) => ROLE_NAMES[r as Role] ?? "System";

export function Audit() {
  const log = useApi<AuditEntry[]>("/audit"), pharmacies = useApi<Pharmacy[]>("/pharmacies"), names = new Map(pharmacies.data?.map((p) => [p.id, p.name]));
  const where = (a: AuditEntry) => (a.pharmacy_id === null ? "Whole platform" : names.get(a.pharmacy_id) ?? "Removed pharmacy");
  const save = () => download("mediconnect-demo-audit.csv", csv([["DEMO DATA, fictional records"], ["When", "Who", "Role", "Action", "Record", "Detail", "Pharmacy"], ...(log.data ?? []).map((a) => [a.created_at, a.actor, roleName(a.role), a.action, a.entity, a.detail, where(a)])]));
  return (
    <>
      <AppHead title="Audit log"><button className="btn btn-plain btn-sm" disabled={!log.data} onClick={save}><Download size={16} aria-hidden />Download CSV</button></AppHead>
      <Loaded from={log} rows={10}>{(rows) => <DataTable name="audit log" rows={rows} pageSize={15} empty={<Notice title="No changes recorded yet">Edits to stock, people and pharmacies appear here.</Notice>} search={(a) => `${a.actor} ${a.detail} ${a.entity}`}
        filters={[{ key: "action", label: "Action", options: [...new Set(rows.map((a) => a.action))].sort().map((x) => ({ value: x, label: sentence(x) })), test: (a, v) => a.action === v }]}
        columns={[
          { key: "when", label: "When", sort: (a) => a.created_at, cell: (a) => <time className="whitespace-nowrap" dateTime={a.created_at}>{dateTime(a.created_at)}</time> },
          { key: "who", label: "Who", sort: (a) => a.actor, cell: (a) => <div><p className="font-medium">{a.actor}</p><p className="text-sm text-muted">{roleName(a.role)}</p></div> },
          { key: "what", label: "What", cell: (a) => <div><p>{sentence(a.action)} {a.entity}</p><p className="text-sm text-muted">{a.detail}</p></div> },
          { key: "where", label: "Where", sort: where, cell: where },
        ]} />}</Loaded>
    </>
  );
}

export function Team() {
  const { user } = useAuth(), people = useApi<User[]>("/users"), pharmacies = useApi<Pharmacy[]>("/pharmacies"), toast = useToast(), admin = user?.role === "super_admin";
  const [adding, setAdding] = useState(false), [switching, setSwitching] = useState<User | null>(null), names = new Map(pharmacies.data?.map((p) => [p.id, p.name]));
  const roles: Role[] = admin ? ["super_admin", "owner", "pharmacist", "staff", "customer"] : ["pharmacist", "staff"];
  const manages = (u: User) => u.id !== user?.id && (admin || u.role === "pharmacist" || u.role === "staff");
  const flip = async (u: User) => { await api("PATCH", `/users/${u.id}`, { active: !u.active }); toast(`${u.name} switched ${u.active ? "off" : "on"}`); };
  return (
    <>
      <AppHead title="Team"><button className="btn btn-primary btn-sm" onClick={() => setAdding(true)}><Plus size={16} aria-hidden />Add account</button></AppHead>
      <Loaded from={people}>{(rows) => <DataTable name="team" rows={rows} empty={<Notice title="No accounts yet" />} search={(u) => `${u.name} ${u.email}`} filters={[{ key: "role", label: "Role", options: [...new Set(rows.map((u) => u.role))].map((r) => ({ value: r, label: ROLE_NAMES[r] })), test: (u, v) => u.role === v }]}
        columns={[
          { key: "name", label: "Person", sort: (u) => u.name, cell: (u) => <div className="flex items-center gap-3"><Mark name={u.name} id={u.id} size={36} round /><div className="min-w-0"><p className="font-medium">{u.name}</p><p className="break-all text-sm text-muted">{u.email}</p></div></div> },
          { key: "role", label: "Role", sort: (u) => u.role, cell: (u) => ROLE_NAMES[u.role] },
          { key: "at", label: "Pharmacy", cell: (u) => (u.pharmacy_id ? names.get(u.pharmacy_id) : "None") },
          { key: "active", label: "Sign-in", sort: (u) => Number(u.active), cell: (u) => (u.active ? "On" : <span className="text-muted">Off</span>) },
          { key: "act", label: "", right: true, cell: (u) => manages(u) && <button className="btn btn-plain btn-sm" aria-label={`Switch ${u.active ? "off" : "on"} ${u.name}`} onClick={() => (u.active ? setSwitching(u) : flip(u).catch((e: Error) => toast(e.message)))}>{u.active ? "Switch off" : "Switch on"}</button> },
        ]} />}</Loaded>
      {adding && pharmacies.data && <Dialog title="Add an account" wide onClose={() => setAdding(false)}><RecordForm submit="Add account" onCancel={() => setAdding(false)} values={{ pharmacy_id: admin ? "" : pharmacies.data[0]?.id }}
        onSubmit={async (v) => { await api("POST", "/users", v); setAdding(false); toast(`${v.name} can sign in now`); }}
        fields={[{ name: "name", label: "Name", maxLength: 120 }, { name: "email", label: "Email", type: "email", maxLength: 160 }, { name: "role", label: "Role", type: "select", options: roles.map((r) => ({ value: r, label: ROLE_NAMES[r] })) },
          { name: "pharmacy_id", label: "Pharmacy", type: "select", optional: admin, disabled: !admin, hint: admin ? "Needed for owners, pharmacists and staff" : undefined, options: pharmacies.data.map((p) => ({ value: p.id, label: p.name })) },
          { name: "password", label: "First password", type: "password", autoComplete: "new-password", minLength: 10, maxLength: 128, full: true, hint: "At least 10 characters. They can change it in Settings" }]} /></Dialog>}
      {switching && <Confirm title={`Switch off ${switching.name}?`} action="Switch off sign-in" onClose={() => setSwitching(null)} onConfirm={() => flip(switching)}>They are signed out at once and cannot sign in until you switch them back on. Their past changes stay in the audit log.</Confirm>}
    </>
  );
}

export function Messages() {
  const list = useApi<Message[]>("/messages"), toast = useToast();
  return (
    <>
      <AppHead title="Messages" />
      <Loaded from={list}>{(rows) => rows.length === 0 ? <div className="panel"><Notice title="The inbox is empty">Messages from the public support page arrive here.</Notice></div> : (
        <ul className="panel divide-y divide-rule">{rows.map((m) => (
          <li key={m.id} className="grid gap-3 p-5 md:grid-cols-[14rem_1fr_auto]"><div className="min-w-0"><p className="font-medium">{m.name}</p><p className="break-all text-sm text-muted">{m.email}</p><p className="text-sm text-muted">{dateTime(m.created_at)}</p></div>
            <div className="min-w-0"><p className="font-medium">{m.topic}{m.resolved && <span className="font-normal text-muted">, resolved</span>}</p><p className="mt-1 whitespace-pre-wrap break-words text-ink-2">{m.body}</p></div>
            <button className="btn btn-plain btn-sm self-start" onClick={() => api("PATCH", `/messages/${m.id}`, { resolved: !m.resolved }).catch((e: Error) => toast(e.message))}>{m.resolved ? "Reopen" : "Mark resolved"}</button></li>
        ))}</ul>
      )}</Loaded>
    </>
  );
}

export function Settings() {
  const { signOut } = useAuth(), [resetting, setResetting] = useState(false);
  return (
    <>
      <AppHead title="Settings" />
      <ProfileForms />
      {IS_DEMO && <section className="panel mt-8 flex flex-wrap items-center justify-between gap-5 p-6"><div><h3 className="h-panel">Demo data</h3><p className="mt-1 max-w-[60ch] text-ink-2">Your changes are saved in this browser only. Reset to bring back the original pharmacies, stock and accounts.</p></div><button className="btn btn-plain btn-sm" onClick={() => setResetting(true)}>Reset demo data</button></section>}
      {resetting && <Confirm title="Reset the demo?" action="Reset demo data" onClose={() => setResetting(false)} onConfirm={async () => { (await import("../../lib/demoApi")).resetDemo(); signOut(); }}>Everything you changed or added in this browser is erased and you are signed out.</Confirm>}
    </>
  );
}
