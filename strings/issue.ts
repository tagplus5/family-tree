// Diagnostics are rendered from the scoped values supplied by the two builders. Never look up
// relatives or records here. A missing name and a literal name like "Unknown" are different.
import type { DateParts, Genealogy } from "./genealogy.ts";

type Name = string | { kind: "unknown" } | { kind: "missingGiven" | "anonymous"; surname: string };
type DateValue = { date: string; dateParts?: DateParts };
type Parent = "father" | "mother";
type Age = number | [number, number];

export const ageLabel = (years: (n: number) => string) => (age: Age) =>
  Array.isArray(age) ? `${age[0]}–${years(age[1])}` : years(age);

type Fields<N, D, P, O> = {
  "misfiled-event": { event: string; date: string | null; note: string };
  "date-format": { event: string; date: string; family?: string };
  "conflicting-dates": { years: string };
  "conflicting-places": { places: string };
  "multiple-parents": { parents: P };
  "married-surname": { surname: string };
  "sex-role": { family: string; role: "husband" | "wife" };
  "parent-age": { name: N; role: Parent; year: number; age: Age; birth: number };
  "born-after-parent-death": { name: N; role: Parent; birth: D; death: D };
  "marriage-age": { age: Age; date: string; family: string };
  "one-parent-family": { family: string; name: N; other: string };
  age: { age: Age };
  "event-outside-life": { event: string; date: string; beforeBirth: boolean; year: number };
  "duplicate-event": { event: string; count: number };
  "cited-after-record": { event: string; date: string; year: number; title: string };
  "possible-duplicate": { death: D; others: O } | { year: number; others: string };
};
type Raw = Fields<Name, DateValue, Name[][], Name[]>;
type Display = Fields<string, string, string, string>;
type Static = "missing-sex" | "death-before-birth";
type Templates = Record<Static, string> & { [K in keyof Display]: (p: Display[K]) => string };

export type Issue = { message: string; severity: string; person: string | null } & (
  { [K in keyof Raw]: { kind: K; params: Raw[K] } }[keyof Raw]
  | { kind: Static | "anachronistic-place"; params?: never }
);

export function issueFormatter(g: Genealogy, t: Templates) {
  const name = (n: Name) => {
    if (typeof n === "string") return n;
    if (n?.kind === "missingGiven") return g.missingGiven(n.surname);
    if (n?.kind === "anonymous") return g.anonymous(n.surname);
    return g.unknown;
  };
  const date = (d: DateValue) => d.dateParts ? g.date(d.dateParts) : d.date;
  return ({ kind, params: p, message }: Issue, eventTypes: Record<string, string>): string => {
    const event = (type: string) => Object.hasOwn(eventTypes, type) ? eventTypes[type] : type;
    if (kind === "missing-sex" || kind === "death-before-birth") return t[kind];
    if (!p) return message; // Includes the owner's place rules.
    switch (kind) {
      case "misfiled-event": return t[kind]({ ...p, event: event(p.event) });
      case "date-format": return t[kind]({ ...p, event: event(p.event) });
      case "conflicting-dates": return t[kind](p);
      case "conflicting-places": return t[kind](p);
      case "multiple-parents": return t[kind]({ parents: p.parents.map((pair) => pair.map(name).join(" & ")).join(" | ") });
      case "married-surname": return t[kind](p);
      case "sex-role": return t[kind](p);
      case "parent-age": return t[kind]({ ...p, name: name(p.name) });
      case "born-after-parent-death": return t[kind]({ ...p, name: name(p.name), birth: date(p.birth), death: date(p.death) });
      case "marriage-age": return t[kind](p);
      case "one-parent-family": return t[kind]({ ...p, name: name(p.name) });
      case "age": return t[kind](p);
      case "event-outside-life": return t[kind]({ ...p, event: event(p.event) });
      case "duplicate-event": return t[kind]({ ...p, event: event(p.event) });
      case "cited-after-record": return t[kind]({ ...p, event: event(p.event) });
      case "possible-duplicate": return t[kind]("death" in p ? { death: date(p.death), others: p.others.map(name).join(", ") } : p);
      default: return message;
    }
  };
}
