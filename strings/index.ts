// Catalogs are split by language and area. Components read their current catalog through useStrings().
// Keep user-facing text here, including dynamic messages and accessibility labels. Use only erasable TypeScript.
// The Worker loads strings/api.ts separately so page strings and server messages stay in different bundles.
// English is the shape and offline fallback. Other languages load only when selected.
// The browser never needs the Worker's API catalog.
import * as english from "./en/site.ts";
import type { Genealogy } from "./genealogy.ts";
import type { Locale, Localized } from "./locale.ts";

type Catalog = Localized<Omit<typeof english, "genealogy">> & { genealogy: Genealogy };
export type SiteStrings = Catalog & { locale: Locale };

const loaders: Record<Exclude<Locale, "en">, () => Promise<Catalog>> = {
  ru: () => import("./ru/site.ts"),
  uk: () => import("./uk/site.ts"),
  es: () => import("./es/site.ts"),
};

export const fallback: SiteStrings = { ...english, locale: "en" };

export async function siteStrings(locale: Locale): Promise<SiteStrings> {
  if (locale === "en") return fallback;
  return { ...await loaders[locale](), locale };
}
