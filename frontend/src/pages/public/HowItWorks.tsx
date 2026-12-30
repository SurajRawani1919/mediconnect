import { Link } from "react-router";
import { PageHead } from "../../components/PublicLayout";
import { useTitle } from "../../lib/format";

const STEPS = [
  ["Add the pharmacy", "A super admin creates it with an address, hours and a demo licence. It gets a public address straight away."],
  ["Add the people", "The owner lists the pharmacists on duty and gives staff their own sign-in."],
  ["Stock the shelf", "Pick medicines from the shared catalogue, then set the batch, quantity, reorder level and expiry date."],
  ["Count once a week", "Staff walk the shelf and enter what is there. The public page shows the new numbers and the date."],
  ["Print the label", "Download the QR label and put it on the door. Customers scan it to see the shelf."],
];

export function HowItWorks() {
  useTitle("How it works");
  return (
    <>
      <PageHead world={4} art={28} title="From an empty shelf to a scanned label">Five steps, done once, then a count each week.</PageHead>
      <div className="wrap grid gap-x-20 gap-y-10 pb-24 lg:grid-cols-[minmax(0,6fr)_minmax(0,5fr)]">
        <ol className="divide-y divide-rule border-t border-field">
          {STEPS.map(([t, d], i) => <li key={t} className="grid grid-cols-[3rem_1fr] gap-x-4 py-7"><span aria-hidden className="font-display text-4xl font-bold leading-none text-accent">{i + 1}</span><div><h2 className="h-item">{t}</h2><p className="mt-1.5 max-w-[50ch] text-ink-2">{d}</p></div></li>)}
        </ol>
        <div className="lg:sticky lg:top-24 lg:self-start">
          <figure className="overflow-hidden rounded-[20px] border border-rule bg-paper-2">
            <iframe src={`${import.meta.env.BASE_URL}shelf.html?theme=light&play=1`} title="Line drawing of a shelf of medicine cartons. Point at a carton and it slides out." className="block aspect-[5/4] w-full" loading="lazy" />
            <figcaption className="border-t border-rule px-5 py-3 text-sm text-ink-2">Point at the shelf to pull a carton forward</figcaption>
          </figure>
          <Link to="/login" className="btn btn-primary mt-6">Try the weekly count</Link>
        </div>
      </div>
    </>
  );
}
