import { count } from "../format.ts";
import { type DatePoint, type Genealogy, slavicNoun } from "../genealogy.ts";

const months = ["январь", "февраль", "март", "апрель", "май", "июнь", "июль", "август", "сентябрь", "октябрь", "ноябрь", "декабрь"];
const genitive = ["января", "февраля", "марта", "апреля", "мая", "июня", "июля", "августа", "сентября", "октября", "ноября", "декабря"];
const instrumental = ["январём", "февралём", "мартом", "апрелем", "маем", "июнем", "июлем", "августом", "сентябрём", "октябрём", "ноябрём", "декабрём"];
const point = ({ year, month, day }: DatePoint, forms = months) =>
  [day, month && (day ? genitive : forms)[month - 1], year].filter(Boolean).join(" ");

export const genealogy = {
  unknown: "Имя неизвестно",
  missingGiven: (surname) => `(имя неизвестно) ${surname}`,
  anonymous: (surname) => surname ? `Живой человек (${surname})` : "Живой человек",
  date(p) {
    const q = p.qualifier;
    if (p.end) {
      if (q === "between") return `между ${point(p, instrumental)} и ${point(p.end, instrumental)}`;
      if (q === "from") return `с ${point(p, genitive)} по ${point(p.end)}`;
      return `${point(p)}–${point(p.end)}`;
    }
    const prefix = q === "before" ? "до " : q === "after" ? "после " : q === "about" ? "около " : "";
    return prefix + point(p, prefix ? genitive : months);
  },
  self: "Тот же человек",
  relative({ up, down, sex }, dependent) {
    const noun = slavicNoun(sex, dependent, "или");
    if (!up || !down) {
      const n = up || down;
      if (n === 1) return up ? noun(["отец", "отца"], ["мать", "матери"], ["родитель", "родителя"])
        : noun(["сын", "сына"], ["дочь", "дочери"], ["ребёнок", "ребёнка"]);
      if (n > 5) return (up ? (dependent ? "предка" : "предок") : (dependent ? "потомка" : "потомок")) + ` в ${n}-м поколении`;
      const p = "пра".repeat(n - 2);
      return up ? noun([p + "дедушка", p + "дедушки"], [p + "бабушка", p + "бабушки"])
        : noun([p + "внук", p + "внука"], [p + "внучка", p + "внучки"]);
    }
    if (up === 1 && down === 1) return noun(["брат", "брата"], ["сестра", "сестры"]);
    if (down === 1) {
      if (up === 2) return noun(["дядя", "дяди"], ["тётя", "тёти"]);
      if (up > 6) return noun(["брат", "брата"], ["сестра", "сестры"]) + ` предка в ${up - 1}-м поколении`;
      const p = "пра".repeat(up - 3);
      return noun([`двоюродный ${p}дедушка`, `двоюродного ${p}дедушки`], [`двоюродная ${p}бабушка`, `двоюродной ${p}бабушки`]);
    }
    if (up === 1) {
      if (down === 2) return noun(["племянник", "племянника"], ["племянница", "племянницы"]);
      if (down > 6) return (dependent ? "потомка" : "потомок") + ` брата или сестры в ${down - 1}-м поколении`;
      const p = "пра".repeat(down - 3);
      return noun([`${p}внучатый племянник`, `${p}внучатого племянника`], [`${p}внучатая племянница`, `${p}внучатой племянницы`]);
    }
    const degree = Math.min(up, down), gap = Math.abs(up - down);
    const stem = ["", "", "двоюродн", "троюродн", "четвероюродн", "пятиюродн", "шестиюродн"][degree] || `${degree}-юродн`;
    const cousin = noun([stem + "ый брат", stem + "ого брата"], [stem + "ая сестра", stem + "ой сестры"]);
    return gap ? `${cousin} (на ${count("ru", gap, "поколение", "поколения", "поколений")} ${up > down ? "выше" : "ниже"})` : cousin;
  },
  spouse(sex, target, dependent) {
    const noun = slavicNoun(sex, dependent, "или");
    const term = noun(["муж", "мужа"], ["жена", "жены"]);
    return target ? `${term} ${target}` : term;
  },
  sentence: (from, rel, to) => `У «${from}» ${rel} — ${to}`,
} as const satisfies Genealogy;
