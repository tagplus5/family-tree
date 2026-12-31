// Small helpers for catalog entries that include values.
import type { Locale } from "./locale.ts";

export function usd(locale: Locale, amount: number): string {
  return new Intl.NumberFormat(locale, { style: "currency", currency: "USD" }).format(amount);
}

const plurals = new Map<Locale, Intl.PluralRules>();

/** Counts are integers. Slavic catalogs supply the one, few and many forms. */
export function form(locale: Locale, n: number, one: string, fewOrOther: string, many?: string): string {
  let rules = plurals.get(locale);
  if (!rules) plurals.set(locale, rules = new Intl.PluralRules(locale));
  switch (rules.select(n)) {
    case "one": return one;
    case "many": return many ?? fewOrOther;
    default: return fewOrOther;
  }
}

export function count(locale: Locale, n: number, one: string, fewOrOther: string, many?: string): string {
  return `${n.toLocaleString(locale)} ${form(locale, n, one, fewOrOther, many)}`;
}

const dates = new Map<string, Intl.DateTimeFormat>();

/** App timestamps are UTC. Historical dates and free text have their own presentation. */
export function formatDate(locale: Locale, iso?: string | null, withTime = false): string {
  if (!iso || !/^\d{4}-\d{2}-\d{2}(?:T|$)/.test(iso)) return iso || "";
  const date = new Date(iso);
  if (!Number.isFinite(date.getTime())) return iso;
  const key = locale + withTime;
  let fmt = dates.get(key);
  if (!fmt) dates.set(key, fmt = new Intl.DateTimeFormat(locale, {
    year: "numeric", month: "short", day: "numeric", timeZone: "UTC",
    ...(withTime ? { hour: "2-digit", minute: "2-digit", hourCycle: "h23" } : {}),
  }));
  return fmt.format(date);
}

/** "1 person", "3 people": n with the right form of the word. */
export const plural = (n: number, one: string, other: string): string => `${n} ${n === 1 ? one : other}`;

/** "A", "A and B", "A, B and C". */
export function list(items: string[]): string {
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}
