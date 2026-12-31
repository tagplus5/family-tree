import { count } from "../format.ts";
import type { DatePoint, Genealogy } from "../genealogy.ts";

const months = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const point = ({ year, month, day }: DatePoint) => [day, month && months[month - 1], year].filter(Boolean).join(" de ");
const article = (p: DatePoint) => (p.day ? "el " : "") + point(p);

function noun(sex: string, dependent: boolean, male: string, female: string) {
  const m = (dependent ? "del " : "") + male, f = (dependent ? "de la " : "") + female;
  return sex === "M" || m === f ? m : sex === "F" ? f : `${m} o ${f}`;
}

export const genealogy = {
  unknown: "Nombre desconocido",
  missingGiven: (surname) => `(nombre desconocido) ${surname}`,
  anonymous: (surname) => surname ? `Persona viva (${surname})` : "Persona viva",
  date(p) {
    const q = p.qualifier;
    if (p.end) {
      if (q === "between") return `entre ${article(p)} y ${article(p.end)}`;
      if (q === "from") return `desde ${article(p)} hasta ${article(p.end)}`;
      return `${point(p)}–${point(p.end)}`;
    }
    if (q === "before" || q === "after") return (q === "before" ? "antes" : "después") + (p.day ? " del " : " de ") + point(p);
    return q === "about" ? `hacia ${article(p)}` : point(p);
  },
  self: "La misma persona",
  relative({ up, down, sex }, dependent) {
    const term = (male: string, female: string) => noun(sex, dependent, male, female);
    if (!up || !down) {
      const n = up || down;
      if (n === 1) return up ? term("padre", "madre") : term("hijo", "hija");
      if (n > 4) return (up ? term("antepasado", "antepasada") : term("descendiente", "descendiente")) + ` de ${n}.ª generación`;
      const prefix = n === 4 ? "tatar" : n === 3 ? "bis" : "";
      return up ? term(prefix + "abuelo", prefix + "abuela") : term((n === 4 ? "tatara" : prefix) + "nieto", (n === 4 ? "tatara" : prefix) + "nieta");
    }
    if (up === 1 && down === 1) return term("hermano", "hermana");
    if (down === 1) {
      if (up === 2) return term("tío", "tía");
      if (up > 5) return term("hermano", "hermana") + ` de un antepasado de ${up - 1}.ª generación`;
      const prefix = up === 5 ? "tatar" : up === 4 ? "bis" : "";
      return term(`tío ${prefix}abuelo`, `tía ${prefix}abuela`);
    }
    if (up === 1) {
      if (down === 2) return term("sobrino", "sobrina");
      if (down > 5) return term("descendiente", "descendiente") + ` de un hermano o hermana en ${down - 1}.ª generación`;
      const prefix = down === 5 ? "tatara" : down === 4 ? "bis" : "";
      return term(`sobrino ${prefix}nieto`, `sobrina ${prefix}nieta`);
    }
    const degree = Math.min(up, down) - 1, gap = Math.abs(up - down);
    const cousin = degree === 1 ? term("primo", "prima") : degree === 2 ? term("primo segundo", "prima segunda")
      : degree === 3 ? term("primo tercero", "prima tercera") : term("primo", "prima") + ` de ${degree}.º grado`;
    const distance = gap === 1 ? "una generación" : count("es", gap, "generación", "generaciones");
    return gap ? `${cousin} (${distance} por ${up > down ? "encima" : "debajo"})` : cousin;
  },
  spouse(sex, target, dependent) {
    const term = sex ? noun(sex, dependent, "esposo", "esposa") : dependent ? "del cónyuge" : "cónyuge";
    return target ? `${term} ${target}` : term;
  },
  sentence: (from, rel, to) => `${to} es ${rel} de ${from}`,
} as const satisfies Genealogy;
