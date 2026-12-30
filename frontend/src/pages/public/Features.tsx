import { Link } from "react-router";
import { PageHead } from "../../components/PublicLayout";
import { useTitle } from "../../lib/format";
import { RoleTable } from "./Home";

const GROUPS: [string, string, [string, string][]][] = [
  ["For the counter", "Less time hunting for a box, or for the notebook that says where it went.", [
    ["Weekly counts", "Walk the shelf, type what you see, and submit. The differences are worked out for you."],
    ["Reorder levels", "Set a level per medicine. Stock at or under it moves to the attention list."],
    ["Expiry dates", "Anything within 60 days of its date is flagged before it reaches a customer."],
  ]],
  ["For the owner", "The state of the shop without standing in it.", [
    ["Overview", "Units at each weekly count, stock by category, and what needs attention today."],
    ["Audit log", "Who changed what, and when, for every record in the pharmacy."],
    ["CSV reports", "Download stock, expiry and audit data and open it in any spreadsheet."],
  ]],
  ["For the customer", "An answer before the walk.", [
    ["Public profile", "Hours, address, pharmacists and stock on a page of its own."],
    ["QR label", "A printable code for the door or the counter that opens that page."],
    ["Saved pharmacies", "Keep the ones nearby and check them from one place."],
  ]],
];

export function Features() {
  useTitle("Features");
  return (
    <>
      <PageHead world={3} art={15} title="What each person gets out of it">The same stock record, shown three ways.</PageHead>
      <div className="wrap">
        {GROUPS.map(([title, line, items]) => (
          <section key={title} className="grid gap-x-16 gap-y-8 border-t border-field py-14 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)]">
            <div><h2 className="h-section">{title}</h2><p className="mt-3 max-w-[32ch] text-ink-2">{line}</p></div>
            <dl className="divide-y divide-rule">{items.map(([t, d]) => <div key={t} className="grid gap-x-8 gap-y-1 py-5 first:pt-1 sm:grid-cols-[12rem_1fr]"><dt className="h-item font-display font-bold">{t}</dt><dd className="max-w-[52ch] text-ink-2">{d}</dd></div>)}</dl>
          </section>
        ))}
      </div>
      <section className="border-t border-rule bg-paper-2"><div className="wrap py-20"><h2 className="h-section">Who can do what</h2><p className="mt-3 max-w-[60ch] text-ink-2">The API checks these rules on every request. One pharmacy’s records are invisible to another.</p><div className="mt-8"><RoleTable /></div><Link to="/login" className="btn btn-primary mt-10">Try a demo role</Link></div></section>
    </>
  );
}
