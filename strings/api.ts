// Worker response text. The English messages define the call signatures for all languages.
import { api as en } from "./en/api.ts";
import { api as ru } from "./ru/api.ts";
import { api as uk } from "./uk/api.ts";
import { api as es } from "./es/api.ts";
import type { Locale, Localized } from "./locale.ts";

export const api = { en, ru, uk, es } satisfies Record<Locale, Localized<typeof en>>;
