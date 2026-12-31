import { count } from "../format.ts";
import { ageLabel, issueFormatter } from "../issue.ts";
import { genealogy } from "./genealogy.ts";

const years = ageLabel((n) => count("uk", n, "рік", "роки", "років"));

export const issues = {
  severity: { error: "Помилка", warn: "Попередження", info: "Довідка" } as Record<string, string>,
  message: issueFormatter(genealogy, {
    "misfiled-event": ({ event, date, note }) =>
      `Подія «${event}»${date ? ` (${date})` : ""} стосується родича («${note}»). Під час експорту з Ancestry такі сімейні події потрапляють до переліку особистих подій.`,
    "date-format": ({ event, date, family }) => family
      ? `У сім’ї ${family} неправильно вказано дату «${date}» для події «${event}».`
      : `Дату «${date}» для події «${event}» записано в нестандартному форматі. Скористайтеся форматом «17 Mar 1923».`,
    "conflicting-dates": ({ years }) => `У записах вказано різні роки народження — ${years}.`,
    "conflicting-places": ({ places }) => `У записах вказано різні місця народження — ${places}.`,
    "missing-sex": "Стать не вказано.",
    "multiple-parents": ({ parents }) =>
      `Вказано кілька батьківських сімей — ${parents}. Перевірте, яка з них правильна. Якщо одна із сімей прийомна або в ній є вітчим чи мачуха, позначте це.`,
    "married-surname": ({ surname }) =>
      `Вказано лише прізвище чоловіка (${surname}). Додайте дівоче прізвище. Якщо воно невідоме, залиште поле прізвища порожнім.`,
    "sex-role": ({ family, role }) => role === "husband"
      ? `Вказано жіночу стать, але в сім’ї ${family} цю людину записано як чоловіка.`
      : `Вказано чоловічу стать, але в сім’ї ${family} цю людину записано як дружину.`,
    "parent-age": ({ name, role, year, age, birth }) =>
      `${role === "father" ? "Батько" : "Мати"} — ${name} (${year} р. н.). На момент народження дитини (${birth}) вік становив би ${years(age)}.`,
    "born-after-parent-death": ({ name, role, birth, death }) =>
      `Дата народження (${birth}) пізніша за дату смерті ${role === "father" ? "батька" : "матері"} (${name}, ${death}).`,
    "marriage-age": ({ age, date, family }) => `На момент укладення шлюбу (${date}) у сім’ї ${family} вік становив би ${years(age)}.`,
    "one-parent-family": ({ family, name, other }) =>
      `У сім’ї ${family} вказано лише одного з батьків — ${name}. У сім’ї ${other} ця людина має чоловіка або дружину. Якщо це діти цієї пари, об’єднайте сім’ї.`,
    "death-before-birth": "Дата смерті передує даті народження.",
    age: ({ age }) => `За цими датами тривалість життя становила б ${years(age)}.`,
    "event-outside-life": ({ event, date, beforeBirth, year }) =>
      `Подія «${event}» (${date}) припадає на час ${beforeBirth ? "до народження" : "після смерті"} (${year}). Можливо, вона стосується іншої людини.`,
    "duplicate-event": ({ event, count: n }) =>
      `Для події «${event}» у дереві є ${count("uk", n, "запис", "записи", "записів")}. Залиште один і перенесіть до нього всі посилання на джерела або поясніть відмінності.`,
    "cited-after-record": ({ event, date, year, title }) =>
      `У записі про подію «${event}» (${date}) є посилання на перепис ${year} року («${title}»). Перепис відбувся до цієї події.`,
    "possible-duplicate": (p) => "death" in p
      ? `Дата смерті (${p.death}) повністю збігається з датою смерті в інших записах (${p.others}). Імовірно, це та сама людина.`
      : `Є інші записи з тим самим іменем і роком народження (${p.year}) — ${p.others}.`,
  }),
} as const;
