"use server";

import type { SupabaseClient } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { createElement } from "react";
import {
  supportReplySchema,
  supportRequestSchema,
} from "@/features/support/schemas";
import { fail, ok, type ActionResult } from "@/lib/result";
import { publicSiteUrl } from "@/lib/site";
import { insertSupportTicket } from "../admin/support";
import { authedContext, mapDbError } from "../auth/action-context";
import { getCurrentUser } from "../auth/guards";
import { sendEmail } from "../email/send";
import { SupportReplyEmail } from "../email/templates";

/** Public contact form. Works signed out; members get the answer in the app as well. */
export async function sendSupportRequest(
  input: unknown,
): Promise<ActionResult<null>> {
  const parsed = supportRequestSchema.safeParse(input);
  if (!parsed.success)
    return fail(
      parsed.error.issues[0]?.path[0] === "email"
        ? "invalid_email"
        : "invalid_input",
      "Invalid request",
    );
  // a filled hidden field is a bot: accept silently and store nothing
  if (parsed.data.website) return ok(null);
  const user = await getCurrentUser();
  const { name, email, topic, message, locale } = parsed.data;
  const { error } = await insertSupportTicket({
    userId: user?.id ?? null,
    name,
    email,
    topic,
    message,
    locale,
  });
  if (error) return mapDbError(error);
  revalidatePath("/", "layout");
  return ok(null);
}

/** Answers (or, with an empty reply, closes) a request. Support staff only, enforced in SQL. */
export async function answerSupportRequest(
  input: unknown,
): Promise<ActionResult<{ emailed: boolean }>> {
  const parsed = supportReplySchema.safeParse(input);
  if (!parsed.success) return fail("invalid_input", "Invalid reply");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const db = ctx.supabase as unknown as SupabaseClient;
  const { error } = await db.rpc("answer_support_ticket", {
    p_id: parsed.data.id,
    p_reply: parsed.data.reply,
  });
  if (error) return mapDbError(error);
  let emailed = false;
  if (parsed.data.reply) {
    const { data } = await db
      .from("support_tickets")
      .select("name, email, message, locale")
      .eq("id", parsed.data.id)
      .maybeSingle();
    if (data) {
      const locale = data.locale === "en" ? "en" : "fr";
      const res = await sendEmail({
        to: String(data.email),
        subject:
          locale === "fr"
            ? "Réponse à votre demande — Carreraa"
            : "Reply to your request — Carreraa",
        react: createElement(SupportReplyEmail, {
          locale,
          name: String(data.name),
          question: String(data.message),
          reply: parsed.data.reply,
          helpUrl: `${publicSiteUrl()}/${locale}/help`,
        }),
        idempotencyKey: `support-${parsed.data.id}`,
      });
      emailed = res.ok;
    }
  }
  revalidatePath("/", "layout");
  return ok({ emailed });
}
