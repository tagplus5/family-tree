import { count } from "../format.ts";
import { ageLabel, issueFormatter } from "../issue.ts";
import { genealogy } from "./genealogy.ts";

const years = ageLabel((n) => count("ru", n, "год", "года", "лет"));

export const issues = {
  severity: { error: "Ошибка", warn: "Предупреждение", info: "Справка" } as Record<string, string>,
  message: issueFormatter(genealogy, {
    "misfiled-event": ({ event, date, note }) =>
      `Событие «${event}»${date ? ` (${date})` : ""} относится к родственнику («${note}»). При экспорте из Ancestry такие семейные события попадают в список личных событий.`,
    "date-format": ({ event, date, family }) => family
      ? `В семье ${family} неверно указана дата «${date}» для события «${event}».`
      : `Дата «${date}» для события «${event}» записана в нестандартном формате. Используйте формат «17 Mar 1923».`,
    "conflicting-dates": ({ years }) => `В записях указаны разные годы рождения — ${years}.`,
    "conflicting-places": ({ places }) => `В записях указаны разные места рождения — ${places}.`,
    "missing-sex": "Пол не указан.",
    "multiple-parents": ({ parents }) =>
      `Указано несколько родительских семей — ${parents}. Проверьте, какая из них верна. Если одна из семей приёмная или в ней есть отчим или мачеха, отметьте это.`,
    "married-surname": ({ surname }) =>
      `Указана только фамилия мужа (${surname}). Добавьте девичью фамилию. Если она неизвестна, оставьте поле фамилии пустым.`,
    "sex-role": ({ family, role }) => role === "husband"
      ? `Указан женский пол, но в семье ${family} этот человек записан как муж.`
      : `Указан мужской пол, но в семье ${family} этот человек записан как жена.`,
    "parent-age": ({ name, role, year, age, birth }) =>
      `${role === "father" ? "Отец" : "Мать"} — ${name} (${year} г. р.). На момент рождения ребёнка (${birth}) возраст составил бы ${years(age)}.`,
    "born-after-parent-death": ({ name, role, birth, death }) =>
      `Дата рождения (${birth}) позже даты смерти ${role === "father" ? "отца" : "матери"} (${name}, ${death}).`,
    "marriage-age": ({ age, date, family }) => `На момент заключения брака (${date}) в семье ${family} возраст составил бы ${years(age)}.`,
    "one-parent-family": ({ family, name, other }) =>
      `В семье ${family} указан только один родитель — ${name}. В семье ${other} у этого человека есть супруг или супруга. Если это дети этой пары, объедините семьи.`,
    "death-before-birth": "Дата смерти предшествует дате рождения.",
    age: ({ age }) => `По этим датам продолжительность жизни составила бы ${years(age)}.`,
    "event-outside-life": ({ event, date, beforeBirth, year }) =>
      `Событие «${event}» (${date}) датировано ${beforeBirth ? "раньше рождения" : "позже смерти"} (${year}). Возможно, оно относится к другому человеку.`,
    "duplicate-event": ({ event, count: n }) =>
      `Для события «${event}» в дереве есть ${count("ru", n, "запись", "записи", "записей")}. Оставьте одну и перенесите в неё все ссылки на источники или поясните различия.`,
    "cited-after-record": ({ event, date, year, title }) =>
      `В записи о событии «${event}» (${date}) есть ссылка на перепись ${year} года («${title}»). Перепись прошла до этого события.`,
    "possible-duplicate": (p) => "death" in p
      ? `Дата смерти (${p.death}) полностью совпадает с датой смерти в других записях (${p.others}). Вероятно, это один и тот же человек.`
      : `Есть другие записи с тем же именем и годом рождения (${p.year}) — ${p.others}.`,
  }),
} as const;
