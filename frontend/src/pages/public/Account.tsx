import { Link, Navigate } from "react-router";
import { PageHead } from "../../components/PublicLayout";
import { ProfileForms } from "../../components/ProfileForms";
import { Loaded, Notice, Skeleton } from "../../components/ui";
import { useApi } from "../../lib/api";
import { useAuth } from "../../lib/auth";
import { useTitle } from "../../lib/format";
import type { Pharmacy } from "../../lib/types";
import { PharmacyCard } from "./Pharmacies";
import { SaveButton } from "./Profile";

export function Account() {
  useTitle("Your account");
  const { user, ready } = useAuth(), list = useApi<Pharmacy[]>("/public/pharmacies");
  if (!ready) return <Skeleton />;
  if (!user) return <Navigate to="/login" replace state={{ from: "/account" }} />;
  return (
    <>
      <PageHead title="Saved pharmacies">Signed in as {user.name}</PageHead>
      <div className="wrap pb-24">
        <Loaded from={list}>{(all) => { const mine = all.filter((p) => user.saved.includes(p.id)); return mine.length ? <div className="divide-y divide-rule border-y border-rule">{mine.map((p) => <div key={p.id} className="pb-6"><PharmacyCard pharmacy={p} /><SaveButton id={p.id} name={p.name} /></div>)}</div>
          : <div className="panel"><Notice title="Nothing saved yet" action={<Link to="/pharmacies" className="btn btn-primary">Browse pharmacies</Link>}>Open a pharmacy and choose Save pharmacy to keep it here.</Notice></div>; }}</Loaded>
        <h2 className="h-section mb-8 mt-20">Your details</h2>
        <ProfileForms />
      </div>
    </>
  );
}
