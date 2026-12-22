import "server-only";
import { publicEnv } from "@/lib/env";
import type { BotLocale } from "./commands";
import { pauseAlerts, searchJobs, userByPhone } from "./handler";

const MENU: Record<BotLocale, string> = {
  fr: "CON Carreraa\n1. Dernières offres\n2. Couper mes alertes",
  en: "CON Carreraa\n1. Latest jobs\n2. Stop my alerts",
};

/** Africa's Talking-style session: `text` is the "*"-joined list of the user's inputs so far. */
export async function ussdReply(
  phone: string,
  text: string,
  locale: BotLocale = "fr",
): Promise<string> {
  const step = text.split("*")[0]?.trim() ?? "";
  if (!step) return MENU[locale];
  if (step === "1") {
    const jobs = await searchJobs("", 3);
    if (!jobs.length)
      return locale === "fr" ? "END Aucune offre." : "END No jobs yet.";
    const list = jobs
      .map((j) => `${j.title}${j.city ? ` (${j.city})` : ""}`.slice(0, 40))
      .join("\n");
    const host = publicEnv().NEXT_PUBLIC_SITE_URL.replace(/^https?:\/\//, "");
    return `END ${list}\n${host}/jobs`;
  }
  if (step === "2") {
    const userId = await userByPhone(phone);
    if (!userId)
      return locale === "fr"
        ? "END Aucun compte lié à ce numéro."
        : "END No account linked to this number.";
    await pauseAlerts(userId);
    return locale === "fr"
      ? "END Alertes désactivées."
      : "END Alerts switched off.";
  }
  return MENU[locale];
}
