import { Link } from "react-router";
import { useTitle } from "../lib";
import { useStrings } from "../i18n";

export function NotFound() {
  const S = useStrings();
  useTitle(S.browse.notFound.title);
  return <div className="wrap page"><h1>{S.browse.notFound.title}</h1><p><Link to="/">{S.browse.notFound.home}</Link></p></div>;
}
