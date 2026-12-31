// Presentation only. The Worker (or preview builder) chooses the events, paths and visible relationships.
// Never infer a missing link from the full tree or use an approximate sort key as a calendar date.
import type { Locale } from "./locale.ts";

export type DatePoint = { year: number; month?: number; day?: number };
export type DateParts = DatePoint & {
  qualifier?: "before" | "after" | "about" | "range" | "between" | "from";
  end?: DatePoint;
};
// Steps up to a common ancestor, then down to the blood relative, then through any marriages.
export type Kinship = { up: number; down: number; sex: string; spouses?: string[] };
export interface Genealogy {
  unknown: string;
  missingGiven(surname: string): string;
  anonymous(surname: string): string;
  date(parts: DateParts): string;
  self: string;
  relative(kinship: Kinship, dependent: boolean): string;
  spouse(sex: string, target: string, dependent: boolean): string;
  sentence(from: string, rel: string, to: string): string;
}

export function localizeDate(display: string, parts: DateParts | null | undefined, locale: Locale, g: Genealogy): string {
  if (locale === "en" || !parts || !display || (parts.month || 0) > 12 || (parts.end?.month || 0) > 12) return display;
  return g.date(parts);
}

type Noun = [nominative: string, genitive: string];
export function slavicNoun(sex: string, dependent: boolean, or: string) {
  const i = dependent ? 1 : 0;
  return (male: Noun, female: Noun, neutral?: Noun) => sex === "M" ? male[i] : sex === "F" ? female[i]
    : neutral ? neutral[i] : `${male[i]} ${or} ${female[i]}`;
}

/** Languages with case inflection need the inner terms in the genitive, as in "wife of son". */
export function relationship(k: Kinship, g: Genealogy): string {
  const spouses = k.spouses || [];
  let term = k.up || k.down ? g.relative(k, spouses.length > 0) : "";
  spouses.forEach((sex, i) => { term = g.spouse(sex, term, i < spouses.length - 1); });
  return term || g.self;
}

type Event = { dateDisplay?: string; dateParts?: DateParts | null };
type Summary = { date?: string; dateParts?: DateParts | null };
type Person = {
  name: string; surname: string; nameKind?: "unknown" | "missingGiven" | "anonymous";
  events: Event[]; birth?: Summary | null; death?: Summary | null;
  relation?: string | null; kinship?: Kinship | null;
};
type Tree = { people: Record<string, Person>; families: Record<string, { events?: Event[] }> };

/** Always start with the original scoped response, leaving its raw records and English displays intact. */
export function localizeTree<T extends Tree>(tree: T, locale: Locale, g: Genealogy): T {
  if (locale === "en") return tree;
  const event = (e: Event) => e.dateDisplay && e.dateParts
    ? { ...e, dateDisplay: localizeDate(e.dateDisplay, e.dateParts, locale, g) } : e;
  const summary = (s?: Summary | null) => s?.date && s.dateParts
    ? { ...s, date: localizeDate(s.date, s.dateParts, locale, g) } : s;
  const people = Object.fromEntries(Object.entries(tree.people).map(([id, p]) => [id, {
    ...p,
    name: p.nameKind === "unknown" ? g.unknown : p.nameKind === "missingGiven" ? g.missingGiven(p.surname.trim())
      : p.nameKind === "anonymous" ? g.anonymous(p.surname.trim()) : p.name,
    relation: p.relation && p.kinship ? relationship(p.kinship, g) : p.relation,
    events: p.events.map(event), birth: summary(p.birth), death: summary(p.death),
  }]));
  const families = Object.fromEntries(Object.entries(tree.families).map(([id, f]) =>
    [id, f.events ? { ...f, events: f.events.map(event) } : f]));
  return { ...tree, people, families };
}

type Step = { from: string; to: string; rel: string };
type Path = { found: boolean; steps?: Step[]; chain?: Step[]; kinship?: Kinship | null };

// The graph API's stable, single-edge codes. Composite labels are always rendered from a Kinship or a chain.
const edges: Record<string, [number, number, string]> = {
  father: [1, 0, "M"], mother: [1, 0, "F"], parent: [1, 0, ""],
  son: [0, 1, "M"], daughter: [0, 1, "F"], child: [0, 1, ""],
  brother: [1, 1, "M"], sister: [1, 1, "F"], sibling: [1, 1, ""],
  husband: [0, 0, "M"], wife: [0, 0, "F"], spouse: [0, 0, ""],
};

/** The supplied people are the already localized, visible names for this view. */
export function localizePath<T extends Path>(path: T, locale: Locale, g: Genealogy, people: Record<string, { name: string }>): T {
  if (locale === "en" || !path.found || !path.steps) return path;
  const name = (id: string) => people[id]?.name || g.unknown;
  const word = ({ rel }: Step) => {
    const [up, down, sex] = edges[rel];
    return up || down ? g.relative({ up, down, sex }, false) : g.spouse(sex, "", false);
  };
  const chain = path.chain || path.steps;
  const label = path.kinship ? relationship(path.kinship, g) : chain.map(word).join(" → ") || g.self;
  const sentence = chain.map((s) => g.sentence(name(s.from), word(s), name(s.to))).join(". ");
  return { ...path, label, sentence, steps: path.steps.map((s) => ({ ...s, rel: word(s) })) };
}
