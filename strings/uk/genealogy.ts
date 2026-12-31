import { count } from "../format.ts";
import { type DatePoint, type Genealogy, slavicNoun } from "../genealogy.ts";

const months = ["січень", "лютий", "березень", "квітень", "травень", "червень", "липень", "серпень", "вересень", "жовтень", "листопад", "грудень"];
const genitive = ["січня", "лютого", "березня", "квітня", "травня", "червня", "липня", "серпня", "вересня", "жовтня", "листопада", "грудня"];
const instrumental = ["січнем", "лютим", "березнем", "квітнем", "травнем", "червнем", "липнем", "серпнем", "вереснем", "жовтнем", "листопадом", "груднем"];
const point = ({ year, month, day }: DatePoint, forms = months) =>
  [day, month && (day ? genitive : forms)[month - 1], year].filter(Boolean).join(" ");

export const genealogy = {
  unknown: "Ім’я невідоме",
  missingGiven: (surname) => `(ім’я невідоме) ${surname}`,
  anonymous: (surname) => surname ? `Жива особа (${surname})` : "Жива особа",
  date(p) {
    const q = p.qualifier;
    if (p.end) {
      if (q === "between") return `між ${point(p, instrumental)} і ${point(p.end, instrumental)}`;
      if (q === "from") return `з ${point(p, genitive)} до ${point(p.end, genitive)}`;
      return `${point(p)}–${point(p.end)}`;
    }
    const prefix = q === "before" ? "до " : q === "after" ? "після " : q === "about" ? "близько " : "";
    return prefix + point(p, prefix ? genitive : months);
  },
  self: "Та сама особа",
  relative({ up, down, sex }, dependent) {
    const noun = slavicNoun(sex, dependent, "або");
    if (!up || !down) {
      const n = up || down;
      if (n === 1) return up ? noun(["батько", "батька"], ["мати", "матері"], ["хтось із батьків", "когось із батьків"])
        : noun(["син", "сина"], ["дочка", "дочки"], ["дитина", "дитини"]);
      if (n > 5) return (up ? (dependent ? "предка" : "предок") : (dependent ? "нащадка" : "нащадок")) + ` у ${n}-му поколінні`;
      if (n === 2) return up ? noun(["дідусь", "дідуся"], ["бабуся", "бабусі"]) : noun(["онук", "онука"], ["онука", "онуки"]);
      const p = "пра".repeat(n - 2);
      return up ? noun([p + "дід", p + "діда"], [p + "бабуся", p + "бабусі"])
        : noun([p + "внук", p + "внука"], [p + "внучка", p + "внучки"]);
    }
    if (up === 1 && down === 1) return noun(["брат", "брата"], ["сестра", "сестри"]);
    if (down === 1) {
      if (up === 2) return noun(["дядько", "дядька"], ["тітка", "тітки"]);
      if (up > 6) return noun(["брат", "брата"], ["сестра", "сестри"]) + ` предка у ${up - 1}-му поколінні`;
      const p = "пра".repeat(up - 3);
      return noun([`двоюрідний ${p}дід`, `двоюрідного ${p}діда`], [`двоюрідна ${p}бабуся`, `двоюрідної ${p}бабусі`]);
    }
    if (up === 1) {
      if (down === 2) return noun(["племінник", "племінника"], ["племінниця", "племінниці"]);
      if (down > 6) return (dependent ? "нащадка" : "нащадок") + ` брата або сестри у ${down - 1}-му поколінні`;
      const p = "пра".repeat(down - 3);
      return noun([`${p}внучатий племінник`, `${p}внучатого племінника`], [`${p}внучата племінниця`, `${p}внучатої племінниці`]);
    }
    const degree = Math.min(up, down), gap = Math.abs(up - down);
    const stem = ["", "", "двоюрідн", "троюрідн", "чотириюрідн", "п’ятиюрідн", "шестиюрідн"][degree] || `${degree}-юрідн`;
    const cousin = noun([stem + "ий брат", stem + "ого брата"], [stem + "а сестра", stem + "ої сестри"]);
    return gap ? `${cousin} (на ${count("uk", gap, "покоління", "покоління", "поколінь")} ${up > down ? "вище" : "нижче"})` : cousin;
  },
  spouse(sex, target, dependent) {
    const noun = slavicNoun(sex, dependent, "або");
    const term = noun(["чоловік", "чоловіка"], ["дружина", "дружини"], ["хтось із подружжя", "когось із подружжя"]);
    return target ? `${term} ${target}` : term;
  },
  sentence: (from, rel, to) => `У «${from}» ${rel} — ${to}`,
} as const satisfies Genealogy;
