import { count } from "../format.ts";
import { ageLabel, issueFormatter } from "../issue.ts";
import { genealogy } from "./genealogy.ts";

const years = ageLabel((n) => count("es", n, "año", "años"));

export const issues = {
  severity: { error: "Error", warn: "Aviso", info: "Información" } as Record<string, string>,
  message: issueFormatter(genealogy, {
    "misfiled-event": ({ event, date, note }) =>
      `El evento «${event}»${date ? ` (${date})` : ""} corresponde a un familiar («${note}»). Ancestry exporta estos eventos familiares como si fueran de la propia persona.`,
    "date-format": ({ event, date, family }) => family
      ? `En la familia ${family}, la fecha «${date}» del evento «${event}» tiene un formato incorrecto.`
      : `La fecha «${date}» del evento «${event}» tiene un formato poco habitual. Usa un formato como «17 Mar 1923».`,
    "conflicting-dates": ({ years }) => `Los documentos indican distintos años de nacimiento (${years}).`,
    "conflicting-places": ({ places }) => `Los documentos indican distintos lugares de nacimiento (${places}).`,
    "missing-sex": "No se ha indicado el sexo.",
    "multiple-parents": ({ parents }) =>
      `Esta persona figura como descendiente en varias familias (${parents}). Comprueba cuál es la correcta. Si alguna es adoptiva o incluye un padrastro o una madrastra, indícalo.`,
    "married-surname": ({ surname }) =>
      `Solo consta el apellido de su marido (${surname}). Añade su apellido de soltera o deja el campo en blanco si no lo conoces.`,
    "sex-role": ({ family, role }) => role === "husband"
      ? `El sexo registrado es femenino, pero la persona figura como marido en la familia ${family}.`
      : `El sexo registrado es masculino, pero la persona figura como esposa en la familia ${family}.`,
    "parent-age": ({ name, role, year, age, birth }) =>
      `${role === "father" ? "El padre" : "La madre"}, ${name} (n. ${year}), tendría ${years(age)} en la fecha de este nacimiento (${birth}).`,
    "born-after-parent-death": ({ name, role, birth, death }) =>
      `El nacimiento (${birth}) es posterior al fallecimiento de ${role === "father" ? "su padre" : "su madre"}, ${name} (${death}).`,
    "marriage-age": ({ age, date, family }) => `Tendría ${years(age)} al casarse (${date}) en la familia ${family}.`,
    "one-parent-family": ({ family, name, other }) =>
      `En la familia ${family} solo figura ${name} como progenitor, pero en la familia ${other} también consta su cónyuge. Si los hijos son de esa pareja, fusiona las dos familias.`,
    "death-before-birth": "La fecha de fallecimiento es anterior a la de nacimiento.",
    age: ({ age }) => `Según estas fechas, habría vivido ${years(age)}.`,
    "event-outside-life": ({ event, date, beforeBirth, year }) =>
      `El evento «${event}» (${date}) es ${beforeBirth ? "anterior al nacimiento" : "posterior al fallecimiento"} (${year}). Puede que corresponda a otra persona.`,
    "duplicate-event": ({ event, count: n }) =>
      `Hay ${count("es", n, "registro", "registros")} del evento «${event}». Conserva uno y reúne en él todas las citas o explica por qué difieren.`,
    "cited-after-record": ({ event, date, year, title }) =>
      `El evento «${event}» (${date}) cita el censo de ${year} («${title}»), que se realizó antes del evento.`,
    "possible-duplicate": (p) => "death" in p
      ? `La fecha de fallecimiento (${p.death}) coincide exactamente con la de ${p.others}. Es probable que se haya registrado dos veces a la misma persona.`
      : `Ya hay registros con el mismo nombre y año de nacimiento (${p.year}) en el árbol (${p.others}).`,
  }),
} as const;
