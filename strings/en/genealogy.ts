import type { DatePoint, Genealogy } from "../genealogy.ts";

const months = ["", "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const point = ({ year, month, day }: DatePoint) => [day, month && (months[month] ?? month), String(year)].filter(Boolean).join(" ");
const ordinal = (n: number) => ({ 1: "1st", 2: "2nd", 3: "3rd" })[n] || `${n}th`;
const gendered = (sex: string, m: string, f: string, n: string) => sex === "M" ? m : sex === "F" ? f : n;

// The canonical English displays are also used by the Worker and mirrored in tools/build.py.
export const genealogy = {
  unknown: "Unknown",
  missingGiven: (surname) => `(unknown) ${surname}`,
  anonymous: (surname) => `Living ${surname}`.trim(),
  date(parts) {
    const text = point(parts), q = parts.qualifier;
    if (parts.end) {
      const end = point(parts.end);
      if (q === "between") return `between ${text} and ${end}`;
      if (q === "from") return `from ${text} to ${end}`;
      return `${text}–${end}`;
    }
    return (q === "before" ? "before " : q === "after" ? "after " : q === "about" ? "c. " : "") + text;
  },
  self: "Self",
  relative({ up, down, sex }, _dependent) {
    if (!up || !down) {
      const base = up ? gendered(sex, "father", "mother", "parent") : gendered(sex, "son", "daughter", "child");
      const generations = up || down;
      if (generations === 1) return base;
      if (generations === 2) return "grand" + base;
      return (generations === 3 ? "great-" : `${ordinal(generations - 2)} great-`) + "grand" + base;
    }
    if (up === 1 && down === 1) return gendered(sex, "brother", "sister", "sibling");
    if (up === 1) {
      const base = gendered(sex, "nephew", "niece", "nibling");
      if (down === 2) return base;
      return (down === 3 ? "grand" : (down === 4 ? "great-" : `${ordinal(down - 3)} great-`) + "grand") + base;
    }
    if (down === 1) {
      const base = gendered(sex, "uncle", "aunt", "parent's sibling");
      if (up === 2) return base;
      return (up === 3 ? "great-" : `${ordinal(up - 2)} great-`) + base;
    }
    const n = Math.min(up, down) - 1, r = Math.abs(up - down);
    const removed = r === 1 ? " once removed" : r === 2 ? " twice removed" : r ? ` ${r}× removed` : "";
    return `${ordinal(n)} cousin${removed}`;
  },
  spouse: (sex, target, _dependent) => gendered(sex, "husband", "wife", "spouse") + (target ? ` of ${target}` : ""),
  sentence: (from, rel, to) => `${from}'s ${rel} is ${to}`,
} as const satisfies Genealogy;
