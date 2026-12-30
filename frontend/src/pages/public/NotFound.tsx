import { Link } from "react-router";
import { useTitle } from "../../lib/format";

export function NotFound({ title = "There is no page here" }: { title?: string }) {
  useTitle("Not found");
  return <div className="wrap py-28"><h1 className="h-page">{title}</h1><p className="lead mt-4">The link may be old, or the record was removed.</p><div className="mt-8 flex flex-wrap items-center gap-6"><Link to="/pharmacies" className="btn btn-primary">See all pharmacies</Link><Link to="/" className="link">Home</Link></div></div>;
}
