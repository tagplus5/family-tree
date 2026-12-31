// Static English messages for pages and Worker handlers without a language context.
import { common } from "./en/common.ts";
import { browse } from "./en/browse.ts";
import { person } from "./en/person.ts";
import { research } from "./en/research.ts";
import { admin } from "./en/admin.ts";
import { api } from "./en/api.ts";
import { places } from "./en/places.ts";

export const S = { common, browse, person, research, admin, api, places } as const;
export type Strings = typeof S;
export { plural, list } from "./format.ts";

// The shared frame is loaded in the active language, with English available offline.
import * as english from "./en/site.ts";
import type { Locale, Localized } from "./locale.ts";

type Catalog = { common: Localized<Pick<typeof english.common, "nav" | "shell" | "site" | "pageTitle" | "load" | "branches" | "chat">> };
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
