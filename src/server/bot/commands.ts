export type BotCommand =
  | { type: "help" }
  | { type: "jobs"; query: string }
  | { type: "stop" }
  | { type: "unknown" };

const fold = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();

/** Parses a WhatsApp/SMS text. Keywords work in French and English. */
export function parseBotCommand(text: string): BotCommand {
  const t = fold(text).replace(/\s+/g, " ");
  if (!t) return { type: "help" };
  const [word, ...rest] = t.split(" ");
  if (["stop", "arret", "arreter", "unsubscribe", "desabonner"].includes(word))
    return { type: "stop" };
  if (
    ["help", "aide", "menu", "hi", "hello", "bonjour", "salut"].includes(word)
  )
    return { type: "help" };
  if (["jobs", "job", "emploi", "emplois", "offres", "offre"].includes(word))
    return { type: "jobs", query: rest.join(" ").slice(0, 60) };
  return { type: "unknown" };
}

export type BotLocale = "en" | "fr";

export function helpText(locale: BotLocale): string {
  return locale === "fr"
    ? "Carreraa : envoyez EMPLOIS [mot-clé ou ville] pour voir les dernières offres, STOP pour couper les alertes, AIDE pour ce menu."
    : "Carreraa: send JOBS [keyword or city] to see the latest jobs, STOP to switch off alerts, HELP for this menu.";
}

export type BotJob = {
  id: string;
  title: string;
  city: string | null;
  org: string | null;
};

export function jobsText(
  locale: BotLocale,
  jobs: BotJob[],
  siteUrl: string,
): string {
  if (!jobs.length)
    return locale === "fr"
      ? "Aucune offre trouvée. Essayez un autre mot-clé."
      : "No jobs found. Try another keyword.";
  const lines = jobs.map(
    (j, i) =>
      `${i + 1}. ${j.title}${j.org ? ` – ${j.org}` : ""}${j.city ? ` (${j.city})` : ""}\n${siteUrl.replace(/\/$/, "")}/${locale}/j/${j.id}`,
  );
  return lines.join("\n");
}

export function stopText(locale: BotLocale, paused: boolean): string {
  if (!paused)
    return locale === "fr"
      ? "Vous n'avez aucun compte Carreraa lié à ce numéro."
      : "No Carreraa account is linked to this number.";
  return locale === "fr"
    ? "Alertes SMS/WhatsApp désactivées. Vous pouvez les réactiver dans Paramètres > Notifications."
    : "SMS/WhatsApp alerts switched off. You can turn them back on in Settings > Notifications.";
}
