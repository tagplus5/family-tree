// Only the site opts into translated API messages. Background work and other clients default to English.
// Keep this context request-local, including across awaits in validation and error handlers.
import { AsyncLocalStorage } from "node:async_hooks";
import { isLocale } from "../strings/locale.ts";
import { api } from "../strings/api.ts";

const messages = new AsyncLocalStorage();

export function withMessages(request, handle) {
  const locale = request.headers.get("X-UI-Locale");
  if (!isLocale(locale) || !new URL(request.url).pathname.startsWith("/api/")) return handle();
  return messages.run(api[locale], handle);
}

export const S = {
  get api() { return messages.getStore() ?? api.en; },
};
