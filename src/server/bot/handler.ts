import "server-only";
import { publicEnv } from "@/lib/env";
import { createAdminClient } from "../admin/client";
import {
  helpText,
  jobsText,
  parseBotCommand,
  stopText,
  type BotJob,
  type BotLocale,
} from "./commands";

async function userLocale(userId: string | null): Promise<BotLocale> {
  if (!userId) return "fr";
  const { data } = await createAdminClient()
    .from("profiles")
    .select("locale")
    .eq("id", userId)
    .maybeSingle();
  return data?.locale === "en" ? "en" : "fr";
}

export async function userByPhone(phone: string): Promise<string | null> {
  const { data } = await createAdminClient().rpc("bot_user_by_phone", {
    p_phone: phone,
  });
  return (data as string | null) ?? null;
}

export async function searchJobs(query: string, limit = 5): Promise<BotJob[]> {
  const { data } = await createAdminClient().rpc("bot_search_jobs", {
    p_query: query,
    p_limit: limit,
  });
  return (data ?? []) as BotJob[];
}

export async function pauseAlerts(userId: string): Promise<void> {
  await createAdminClient().rpc("bot_pause_alerts", { p_user: userId });
}

/** One inbound text from a phone number → the reply text. Public job data only unless the number is linked. */
export async function replyToText(
  phone: string,
  text: string,
): Promise<string> {
  const userId = await userByPhone(phone);
  const locale = await userLocale(userId);
  const cmd = parseBotCommand(text);
  switch (cmd.type) {
    case "jobs":
      return jobsText(
        locale,
        await searchJobs(cmd.query, 3),
        publicEnv().NEXT_PUBLIC_SITE_URL,
      );
    case "stop":
      if (userId) await pauseAlerts(userId);
      return stopText(locale, Boolean(userId));
    default:
      return helpText(locale);
  }
}
