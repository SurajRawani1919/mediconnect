import { Menu, X } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router";
import { pictureOf } from "../lib/packs";
import { can, useAuth } from "../lib/auth";

export function Logo({ onNavy }: { onNavy?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5 font-display text-xl font-bold tracking-tight">
      <svg viewBox="0 0 32 32" width="30" height="30" aria-hidden><rect width="32" height="32" rx="8" className={onNavy ? "fill-mint" : "fill-accent"} /><path d="M8 22V10l8 8 8-8v12" fill="none" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" className={onNavy ? "stroke-navy" : "stroke-accent-ink"} /></svg>
      MediConnect
    </span>
  );
}

export function DemoBanner() {
  return <p className="no-print bg-low-soft px-5 py-1.5 text-center text-sm text-low"><strong className="font-semibold">Demo data.</strong> Every pharmacy, person, medicine brand and licence number here is fictional.</p>;
}

/** After a client-side move, start at the top and put focus on the new page. */
export function useRouteFocus() {
  const { pathname } = useLocation(), main = useRef<HTMLElement>(null), first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    window.scrollTo(0, 0);
    main.current?.focus({ preventScroll: true });
  }, [pathname]);
  return main;
}

const LINKS = [["/pharmacies", "Pharmacies"], ["/medicines", "Medicines"], ["/features", "Features"], ["/how-it-works", "How it works"], ["/contact", "Support"]] as const;

export function PublicLayout() {
  const { user, signOut } = useAuth(), main = useRouteFocus(), { pathname } = useLocation();
  const [open, setOpen] = useState(false), over = pathname === "/" && !open, toggle = useRef<HTMLButtonElement>(null);
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    const close = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); toggle.current?.focus(); } };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [open]);

  const item = ({ isActive }: { isActive: boolean }) => `whitespace-nowrap rounded-md py-2 ${over ? "text-on-world hover:underline" : isActive ? "font-medium text-accent" : "text-ink-2 hover:text-accent"}`;
  const quiet = `btn btn-sm ${over ? "hover:bg-white/15" : "hover:bg-paper-3"}`;
  const home = can(user, "dashboard") ? { to: "/app", label: "Open dashboard" } : { to: "/account", label: "Your account" };
  const actions = user ? (
    <><button className={quiet} onClick={signOut}>Sign out</button><Link to={home.to} className={`btn btn-sm ${over ? "btn-world" : "btn-primary"}`}>{home.label}</Link></>
  ) : <><Link to="/register" className={quiet}>Register</Link><Link to="/login" className={`btn btn-sm ${over ? "btn-world" : "btn-primary"}`}>Sign in</Link></>;

  return (
    <>
      <a href="#main" className="btn btn-primary fixed left-4 top-4 z-50 -translate-y-24 focus:translate-y-0">Skip to content</a>
      <DemoBanner />
      <header className={`no-print z-30 ${over ? "on-world absolute inset-x-0" : "sticky top-0 border-b border-rule bg-paper"}`}>
        <div className="wrap flex h-16 items-center gap-8">
          <Link to="/" aria-label="MediConnect home" className="inline-flex rounded-md"><Logo onNavy={over} /></Link>
          <nav aria-label="Main" className="hidden gap-7 lg:flex">{LINKS.map(([to, label]) => <NavLink key={to} to={to} className={item}>{label}</NavLink>)}</nav>
          <div className="ml-auto hidden items-center gap-2 lg:flex">{actions}</div>
          <button ref={toggle} className={`icon-btn ml-auto lg:hidden ${over ? "!text-on-world hover:!bg-white/15" : ""}`} aria-label={open ? "Close menu" : "Open menu"} aria-expanded={open} aria-controls="menu" onClick={() => setOpen(!open)}>{open ? <X size={22} aria-hidden /> : <Menu size={22} aria-hidden />}</button>
        </div>
        {open && (
          <div id="menu" className="absolute inset-x-0 border-b border-rule bg-paper lg:hidden">
            <nav aria-label="Main" className="wrap flex flex-col py-3 text-lg">{LINKS.map(([to, label]) => <NavLink key={to} to={to} className={item}>{label}</NavLink>)}<div className="mt-3 flex gap-2 border-t border-rule pt-4 pb-2">{actions}</div></nav>
          </div>
        )}
      </header>
      <main id="main" ref={main} tabIndex={-1} className="min-h-[60dvh] outline-none"><Outlet /></main>
      <footer className="no-print on-navy bg-navy text-on-navy-2">
        <div className="wrap grid gap-10 py-14 md:grid-cols-[1fr_auto]">
          <div>
            <Link to="/" aria-label="MediConnect home" className="inline-block rounded-md text-on-navy"><Logo onNavy /></Link>
            <p className="mt-4 max-w-[52ch]">A portfolio demonstration. It does not sell medicine, give medical advice or represent any real pharmacy, and nothing here is a government credential.</p>
          </div>
          <nav aria-label="Footer" className="grid grid-cols-2 gap-x-10 gap-y-2 self-start sm:grid-cols-3">
            {[...LINKS, ["/login", "Sign in"] as const].map(([to, label]) => <Link key={to} to={to} className="whitespace-nowrap rounded py-1 hover:text-on-navy hover:underline">{label}</Link>)}
          </nav>
        </div>
      </footer>
    </>
  );
}

/** With a world, the page opens on that colour with a medicine beside the title. */
export function PageHead({ title, children, world, art }: { title: string; children?: ReactNode; world?: number; art?: number }) {
  if (!world) return <header className="wrap pb-10 pt-14 md:pt-20"><h1 className="h-page">{title}</h1>{children && <p className="lead mt-4 max-w-[60ch]">{children}</p>}</header>;
  return (
    <header className={`page-head world-${world} on-world`}>
      <div className="wrap grid items-center md:grid-cols-[minmax(0,7fr)_minmax(0,4fr)]">
        <div className="py-12 md:py-20"><h1 className="h-poster">{title}</h1>{children && <p className="mt-4 max-w-[52ch] text-lg text-on-world-2">{children}</p>}</div>
        {art && <img src={pictureOf(art)} alt="" width={900} height={900} className="page-head-art" />}
      </div>
    </header>
  );
}
