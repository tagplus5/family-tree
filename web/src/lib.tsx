// Small shared helpers and components for the React pages.
import { useEffect, type ReactNode } from "react";
import { Link } from "react-router";
import { useData } from "./data";
import type { Person } from "./types";
import { useStrings } from "./i18n";

export const norm = (s: string) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
export const isUnknown = (p?: Person | null) => !p || p.nameKind === "unknown";

export const branchColor = (key: string | undefined, known: Record<string, unknown>) => `var(--b-${key && key in known ? key : "other"})`;

/** The site's title and family name, from the tree's config. */
export function useSite() {
  const S = useStrings();
  const { D } = useData();
  return { ...S.common.site, ...(D.research.site || {}) };
}

/** Set the document title: "<page> · <site>". */
export function useTitle(page: string | null) {
  const S = useStrings();
  const site = useSite();
  useEffect(() => { document.title = page ? S.common.pageTitle(page, site.title) : site.title; }, [page, site.title, S]);
}

/** A link to a person's page (plain text when they aren't in the tree). */
export function PersonLink({ id, children }: { id: string; children?: ReactNode }) {
  const { D } = useData();
  const S = useStrings();
  const p = D.people[id];
  if (!p) return <>{children ?? S.common.unknown}</>;
  return <Link to={`/person/${id}`}>{children ?? p.name}</Link>;
}
