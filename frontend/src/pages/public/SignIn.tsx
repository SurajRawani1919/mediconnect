import { useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router";
import { RecordForm } from "../../components/ui";
import { api, IS_DEMO } from "../../lib/api";
import { can, useAuth } from "../../lib/auth";
import { useTitle } from "../../lib/format";
import type { Session, User } from "../../lib/types";

// Published on purpose: these accounts hold fictional data only
const DEMO_PASSWORD = "demo-pass-2468";
const DEMO = [
  ["admin", "Super admin", "All five pharmacies, licences, catalogue and messages"],
  ["owner", "Pharmacy owner", "CityCare: people, team, stock and audit log"],
  ["pharmacist", "Registered pharmacist (demo)", "CityCare: stock, batches and expiry dates"],
  ["staff", "Pharmacy staff", "CityCare: quantities and the weekly count"],
  ["customer", "Customer", "Saved pharmacies and the public pages"],
];

export function useSignIn() {
  const { start } = useAuth(), go = useNavigate(), from = (useLocation().state as { from?: string } | null)?.from;
  return (s: Session) => { start(s); go(from && (can(s.user, "dashboard") || !from.startsWith("/app")) ? from : landing(s.user), { replace: true }); };
}
const landing = (u: User) => (can(u, "dashboard") ? "/app" : "/account");

export function Login() {
  useTitle("Sign in");
  const { user } = useAuth(), [had] = useState(!!user), enter = useSignIn(), [busy, setBusy] = useState(""), [error, setError] = useState("");
  if (user && had) return <Navigate to={landing(user)} replace />;
  async function demo(name: string) {
    setBusy(name); setError("");
    try { enter(await api<Session>("POST", "/auth/login", { email: `${name}@mediconnect.example`, password: DEMO_PASSWORD })); }
    catch (e) { setError((e as Error).message); setBusy(""); }
  }
  return (
    <div className="wrap grid gap-x-20 gap-y-14 py-14 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:py-20">
      <section>
        <h1 className="h-page">Sign in</h1>
        <div className="mt-8"><RecordForm columns={false} submit="Sign in" onSubmit={async (v) => enter(await api<Session>("POST", "/auth/login", v))} fields={[
          { name: "email", label: "Email", type: "email", autoComplete: "username" }, { name: "password", label: "Password", type: "password", autoComplete: "current-password" }]} /></div>
        <p className="mt-6 text-ink-2">New here? <Link to="/register" className="link">Register as a customer</Link></p>
      </section>
      <section aria-labelledby="demo" className="rounded-[20px] border border-rule bg-paper-2 p-6 sm:p-8">
        <h2 id="demo" className="h-item">Or step in as a demo role</h2>
        <ul className="mt-5 divide-y divide-rule border-y border-rule">{DEMO.map(([name, role, what]) => (
          <li key={name} className="flex items-center justify-between gap-5 py-3.5"><div><p className="font-semibold">{role}</p><p className="text-sm text-ink-2">{what}</p></div><button className="btn btn-plain btn-sm" disabled={!!busy} onClick={() => demo(name)} aria-label={`Sign in as ${role}`}>{busy === name ? "Opening" : "Use this"}</button></li>
        ))}</ul>
        {error && <p role="alert" className="mt-4 text-out">{error}</p>}
      </section>
    </div>
  );
}

export function Register() {
  useTitle("Register");
  const enter = useSignIn();
  return (
    <div className="wrap py-14 lg:py-20"><div className="max-w-lg">
      <h1 className="h-page">Register as a customer</h1>
      <p className="lead mt-4">Save pharmacies and check their shelves from one page. Pharmacy accounts are made by an owner or admin.</p>
      <p className="mt-6 rounded-lg bg-low-soft px-4 py-3 text-low">{IS_DEMO ? "This demo account lives in this browser only." : "This is a demonstration."} Do not use a password you use elsewhere.</p>
      <div className="mt-8"><RecordForm columns={false} submit="Create account" onSubmit={async (v) => enter(await api<Session>("POST", "/auth/register", v))} fields={[
        { name: "name", label: "Your name", autoComplete: "name", maxLength: 120 }, { name: "email", label: "Email", type: "email", autoComplete: "username", maxLength: 160 },
        { name: "password", label: "Password", type: "password", autoComplete: "new-password", minLength: 10, maxLength: 128, hint: "At least 10 characters" }]} /></div>
      <p className="mt-6 text-ink-2">Already registered? <Link to="/login" className="link">Sign in</Link></p>
    </div></div>
  );
}
