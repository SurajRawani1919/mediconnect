import { useState } from "react";
import { PageHead } from "../../components/PublicLayout";
import { RecordForm } from "../../components/ui";
import { api, IS_DEMO } from "../../lib/api";
import { useTitle } from "../../lib/format";

const QUESTIONS = [
  ["Can I buy medicine here?", "No. The pharmacies, prices and stock are fictional. For anything about your health, speak to a real pharmacist or doctor."],
  ["Are the licence numbers real?", "No. They all start with DEMO and were never issued by any authority."],
  ["Where do my changes go?", IS_DEMO ? "They stay in this browser. Nobody else sees them, and you can reset them from Settings in the dashboard." : "They are saved to this demonstration’s database."],
];

export function Contact() {
  useTitle("Support");
  const [sent, setSent] = useState(false);
  return (
    <>
      <PageHead world={6} art={23} title="Ask about the demo">{IS_DEMO ? "This copy runs in your browser. A message here goes to the demo’s own inbox, which you can open as the super admin." : "Messages go to the super admin’s inbox in the dashboard."}</PageHead>
      <div className="wrap grid gap-x-20 gap-y-14 pb-24 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        <section aria-label="Send a message">
          {sent ? <div role="status" className="rounded-[14px] bg-accent-soft p-8"><h2 className="h-item">Your message is in the inbox</h2><p className="mt-2 text-ink-2">{IS_DEMO ? "It was saved in this browser only. Sign in as the super admin and open Messages to read it." : "The super admin can read it under Messages."}</p><button className="btn btn-plain mt-5" onClick={() => setSent(false)}>Write another</button></div>
            : <RecordForm submit="Send message" onSubmit={async (v) => { await api("POST", "/public/messages", v); setSent(true); }} fields={[
                { name: "name", label: "Your name", autoComplete: "name", maxLength: 120 }, { name: "email", label: "Email", type: "email", autoComplete: "email", maxLength: 160 },
                { name: "topic", label: "Topic", type: "select", full: true, options: ["Using the demo", "A problem on the site", "The code behind it", "Something else"].map((x) => ({ value: x, label: x })) },
                { name: "body", label: "Message", type: "textarea", minLength: 10, maxLength: 2000 },
              ]} />}
        </section>
        <section aria-labelledby="faq"><h2 id="faq" className="h-item">Common questions</h2><dl className="mt-4 divide-y divide-rule">{QUESTIONS.map(([q, a]) => <div key={q} className="py-5"><dt className="font-semibold">{q}</dt><dd className="mt-1 text-ink-2">{a}</dd></div>)}</dl></section>
      </div>
    </>
  );
}
