// The menu uses autonyms so visitors can always recognize their language.
export const languages = {
  en: "English",
  ru: "Русский",
  uk: "Українська",
  es: "Español",
} as const;

export type Locale = keyof typeof languages;
export const isLocale = (value: unknown): value is Locale =>
  typeof value === "string" && Object.hasOwn(languages, value);

/** Follow the browser's preference order, ignoring unsupported and malformed language tags. */
export function browserLocale(languages: readonly string[], fallback: string): Locale {
  for (const tag of languages.length ? languages : [fallback]) {
    try {
      const language = new Intl.Locale(tag).language;
      if (isLocale(language)) return language;
    } catch { /* try the next preference */ }
  }
  return "en";
}
