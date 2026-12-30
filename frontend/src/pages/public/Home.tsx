import { Check, Minus } from "lucide-react";
import { Link } from "react-router";
import dashboard from "../../assets/dashboard.webp";
import { PharmacyLabel } from "../../components/Pharmacy";
import { StockLookup } from "../../components/StockLookup";
import { Loaded } from "../../components/ui";
import { useApi } from "../../lib/api";
import { useTitle } from "../../lib/format";
import type { Pharmacy } from "../../lib/types";

export const ROLE_ROWS: [string, boolean[]][] = [
  ["Look up public stock", [true, true, true, true, true]],
  ["Submit the weekly count", [true, true, true, true, false]],
  ["Edit batches and expiry dates", [true, true, true, false, false]],
  ["Manage pharmacists and team", [true, true, false, false, false]],
  ["Edit licences and the catalogue", [true, false, false, false, false]],
];

export function RoleTable() {
  const roles = ["Super admin", "Owner", "Pharmacist", "Staff", "Customer"];
  return (
    <>
    <dl className="divide-y divide-rule border-y border-rule md:hidden">{ROLE_ROWS.map(([task, cells]) => <div key={task} className="py-4"><dt className="font-semibold">{task}</dt><dd className="mt-0.5 text-ink-2">{cells.every(Boolean) ? "Everyone" : roles.filter((_, i) => cells[i]).join(", ")}</dd></div>)}</dl>
    <div className="hidden overflow-x-auto md:block" tabIndex={0} role="region" aria-label="What each role can do">
      <table className="table min-w-[40rem]">
        <thead><tr><th scope="col"><span className="sr-only">Task</span></th>{roles.map((r) => <th key={r} scope="col" style={{ textAlign: "center" }}>{r}</th>)}</tr></thead>
        <tbody>{ROLE_ROWS.map(([task, cells]) => (
          <tr key={task}><th scope="row" className="!text-base !text-ink">{task}</th>{cells.map((yes, i) => <td key={i}><span className="grid place-items-center">{yes ? <Check size={20} className="text-accent" aria-label="Yes" /> : <Minus size={18} className="text-field" aria-label="No" />}</span></td>)}</tr>
        ))}</tbody>
      </table>
    </div>
    </>
  );
}

export function Home() {
  useTitle();
  const pharmacies = useApi<Pharmacy[]>("/public/pharmacies");
  return (
    <>
      <section className="wrap grid items-center gap-x-16 gap-y-10 py-12 lg:min-h-[calc(100svh-6.5rem)] lg:grid-cols-[minmax(0,6fr)_minmax(0,6fr)] lg:py-10">
        <div>
          <h1 className="h-hero">See which pharmacy has it in stock</h1>
          <p className="lead mt-6 max-w-[38ch]">Every pharmacy gets a public page, a counted shelf and one dashboard.</p>
          <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-4"><Link to="/login" className="btn btn-primary">Try the dashboard</Link><Link to="/pharmacies" className="link">Browse pharmacies</Link></div>
        </div>
        <StockLookup />
      </section>

      <section className="border-y border-rule bg-paper-2">
        <div className="wrap grid items-center gap-x-20 gap-y-12 py-20 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:py-28">
          <div className="grid place-items-center lg:place-items-start"><Loaded from={pharmacies} rows={6}>{(p) => p[0] ? <PharmacyLabel pharmacy={p[0]} /> : null}</Loaded></div>
          <div>
            <h2 className="h-section">One label on the door opens the whole pharmacy</h2>
            <p className="lead mt-5 max-w-[48ch]">Scan it. The code is live.</p>
            <dl className="mt-10 grid gap-x-10 gap-y-6 sm:grid-cols-2">
              {[["Who runs it", "Holder and demo licence"], ["Who is on duty", "Pharmacists and shifts"], ["What is on the shelf", "Medicines, prices, units"], ["How fresh it is", "The last count"]].map(([t, d]) => <div key={t} className="border-t border-field pt-3"><dt className="font-semibold">{t}</dt><dd className="text-ink-2">{d}</dd></div>)}
            </dl>
          </div>
        </div>
      </section>

      <section className="wrap py-20 lg:py-32">
        <div className="flex flex-wrap items-end justify-between gap-x-12 gap-y-4"><h2 className="h-section max-w-[16ch]">Monday’s shelf, on one screen</h2><p className="lead max-w-[36ch]">Late counts, short stock and dates about to pass come first.</p></div>
        <figure className="mt-12"><img src={dashboard} width={1440} height={900} loading="lazy" alt="The MediConnect overview: a chart of units at each weekly count beside a list of stock that needs attention" className="h-auto w-full rounded-[14px] border border-rule" /><figcaption className="mt-3 text-sm text-muted">The super admin overview in this demo, with sample data</figcaption></figure>
      </section>

      <section className="wrap pb-20 lg:pb-32"><h2 className="h-section max-w-[18ch]">Everyone sees only their own counter</h2><div className="mt-10"><RoleTable /></div></section>

      <section className="on-navy border-b border-navy-2 bg-navy text-on-navy">
        <div className="wrap grid items-end gap-8 py-20 lg:grid-cols-[1fr_auto] lg:py-28"><h2 className="h-page max-w-[18ch]">Sign in as an owner and count a shelf</h2><Link to="/login" className="btn btn-mint justify-self-start">Choose a demo role</Link></div>
      </section>
    </>
  );
}
