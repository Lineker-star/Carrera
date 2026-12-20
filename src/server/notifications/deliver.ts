import "server-only";
import { createElement } from "react";
import { publicEnv } from "@/lib/env";
import { buildIcs } from "@/features/jobs/schemas";
import type { Database } from "@/types/database.types";
import { createAdminClient } from "../admin/client";
import {
  DigestEmail,
  NotificationEmail,
  type EmailLocale,
} from "../email/templates";
import {
  emailConfigured,
  sendEmail,
  type EmailAttachment,
} from "../email/send";
import { sendReceiptEmail } from "../payments/receipt-email";
import { pushConfigured, sendPush } from "./push";

type Notification = Database["public"]["Tables"]["notifications"]["Row"];
type State = "sent" | "skipped" | "failed" | "pending";
type Localized = { en?: string; fr?: string };

const MAX_ATTEMPTS = 5;

function site(locale: EmailLocale, path: string) {
  const base = publicEnv().NEXT_PUBLIC_SITE_URL.replace(/\/$/, "");
  return `${base}/${locale}${path.startsWith("/") ? path : `/${path}`}`;
}
const pick = (v: unknown, locale: EmailLocale) => {
  const l = (v ?? {}) as Localized;
  return l[locale] ?? l.en ?? "";
};

async function recipient(userId: string) {
  const admin = createAdminClient();
  const [{ data: u }, { data: p }] = await Promise.all([
    admin.auth.admin.getUserById(userId),
    admin.from("profiles").select("locale").eq("id", userId).maybeSingle(),
  ]);
  return {
    email: u.user?.email ?? null,
    locale: (p?.locale === "en" ? "en" : "fr") as EmailLocale,
  };
}

async function emailOne(n: Notification): Promise<State> {
  if (!emailConfigured()) return "skipped";
  const admin = createAdminClient();
  const { email, locale } = await recipient(n.user_id);
  if (!email) return "skipped";
  const data = (n.data ?? {}) as Record<string, unknown>;
  const prefsUrl = site(locale, "/settings/notifications");
  const title = pick(n.title, locale);

  if (n.kind === "payment.succeeded") {
    // the receipt email (with the PDF) is the email for this event
    const orderId = typeof data.order_id === "string" ? data.order_id : null;
    if (!orderId) return "skipped";
    return (await sendReceiptEmail(orderId)) ? "sent" : "skipped";
  }

  let react;
  const attachments: EmailAttachment[] = [];
  if (n.kind === "job.alert" && Array.isArray(data.job_ids)) {
    const ids = (data.job_ids as string[]).slice(0, 10);
    const { data: jobs } = await admin
      .from("jobs")
      .select("id, title, city, organizations(name)")
      .in("id", ids)
      .eq("status", "published");
    if (!jobs?.length) return "skipped";
    react = createElement(DigestEmail, {
      locale,
      title,
      prefsUrl,
      moreUrl: site(locale, "/jobs"),
      jobs: jobs.map((j) => ({
        title: j.title,
        org: j.organizations?.name ?? "",
        city: j.city,
        url: site(locale, `/j/${j.id}`),
      })),
    });
  } else {
    let extra: string | undefined;
    if (
      n.kind === "interview.scheduled" &&
      typeof data.interview_id === "string"
    ) {
      const { data: iv } = await admin
        .from("interviews")
        .select(
          "id, scheduled_at, duration_min, mode, location_or_link, status",
        )
        .eq("id", data.interview_id)
        .maybeSingle();
      if (iv && iv.status === "scheduled") {
        attachments.push({
          filename: "interview.ics",
          contentType: "text/calendar",
          content: Buffer.from(
            buildIcs({
              uid: iv.id,
              start: new Date(iv.scheduled_at),
              minutes: iv.duration_min,
              title,
              description: pick(n.body, locale),
              location: iv.location_or_link,
            }),
          ),
        });
        extra =
          locale === "fr"
            ? "Le fichier calendrier (.ics) est joint à cet e-mail."
            : "The calendar file (.ics) is attached to this email.";
      }
    }
    react = createElement(NotificationEmail, {
      locale,
      title,
      body: pick(n.body, locale),
      url: site(locale, n.link ?? "/notifications"),
      prefsUrl,
      extra,
    });
  }
  const res = await sendEmail({
    to: email,
    subject: title,
    react,
    attachments,
    unsubscribeUrl: prefsUrl,
    idempotencyKey: `notification-${n.id}`,
  });
  if (res.ok) return "sent";
  return res.retryable ? "pending" : "failed";
}

async function pushOne(n: Notification): Promise<State> {
  if (!pushConfigured()) return "skipped";
  const admin = createAdminClient();
  const { data: subs } = await admin
    .from("push_subscriptions")
    .select("id, endpoint, p256dh, auth")
    .eq("user_id", n.user_id);
  if (!subs?.length) return "skipped";
  const { locale } = await recipient(n.user_id);
  const payload = {
    title: pick(n.title, locale),
    body: pick(n.body, locale),
    url: site(locale, n.link ?? "/notifications"),
    tag: n.kind,
  };
  let sent = 0;
  let retry = 0;
  for (const s of subs) {
    const out = await sendPush(s, payload);
    if (out === "sent") sent++;
    else if (out === "gone")
      await admin.from("push_subscriptions").delete().eq("id", s.id);
    else retry++;
  }
  if (sent > 0) return "sent";
  return retry > 0 ? "pending" : "skipped";
}

/** Delivers pending emails and web pushes for notifications. Safe to run concurrently (rows are claimed). */
export async function deliverNotifications(limit = 50) {
  const admin = createAdminClient();
  const { data: rows, error } = await admin.rpc(
    "claim_notification_deliveries",
    { p_limit: limit },
  );
  if (error) throw new Error(error.message);
  let email = 0;
  let push = 0;
  for (const n of rows ?? []) {
    const patch: { email_state?: State; push_state?: State } = {};
    try {
      if (n.email_state === "pending") patch.email_state = await emailOne(n);
    } catch {
      patch.email_state = "pending";
    }
    try {
      if (n.push_state === "pending") patch.push_state = await pushOne(n);
    } catch {
      patch.push_state = "pending";
    }
    // out of attempts: stop retrying
    if (n.delivery_attempts >= MAX_ATTEMPTS) {
      if (patch.email_state === "pending") patch.email_state = "failed";
      if (patch.push_state === "pending") patch.push_state = "failed";
    }
    if (patch.email_state === "sent") email++;
    if (patch.push_state === "sent") push++;
    await admin.from("notifications").update(patch).eq("id", n.id);
  }
  return { claimed: rows?.length ?? 0, email, push };
}
