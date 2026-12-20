import { hasLocale } from "next-intl";
import { getRequestConfig } from "next-intl/server";
import { mergeMessages } from "./merge";
import { FULL_LOCALES, routing } from "./routing";

export default getRequestConfig(async ({ requestLocale }) => {
  const requested = await requestLocale;
  const locale = hasLocale(routing.locales, requested)
    ? requested
    : routing.defaultLocale;
  const own = (await import(`../../messages/${locale}.json`)).default;
  // beta locales are partial: missing keys fall back to English
  const messages = (FULL_LOCALES as readonly string[]).includes(locale)
    ? own
    : mergeMessages((await import("../../messages/en.json")).default, own);

  return { locale, timeZone: "Africa/Douala", messages };
});
