import { Bell } from "lucide-react";
import type { Metadata } from "next";
import {
  getFormatter,
  getTranslations,
  setRequestLocale,
} from "next-intl/server";
import { EmptyState } from "@/components/brand/empty-state";
import {
  MarkAllRead,
  OpenNotification,
} from "@/features/jobs/notification-actions";
import { requireOnboardedUser } from "@/server/auth/guards";
import { listNotifications } from "@/server/queries/jobs";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/notifications">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "notifications" });
  return { title: t("title") };
}

export default async function NotificationsPage({
  params,
}: PageProps<"/[locale]/notifications">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const l = locale === "en" ? "en" : "fr";
  const { user } = await requireOnboardedUser("/notifications");
  const [t, format, rows] = await Promise.all([
    getTranslations("notifications"),
    getFormatter(),
    listNotifications(user.id),
  ]);
  const unread = rows.filter((r) => !r.read_at).length;
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">{t("title")}</h1>
        <MarkAllRead disabled={unread === 0} />
      </header>
      {rows.length === 0 ? (
        <EmptyState
          icon={Bell}
          title={t("emptyTitle")}
          description={t("emptyBody")}
        />
      ) : (
        <ul className="divide-y rounded-xl border bg-card">
          {rows.map((n) => {
            const title = (n.title as Record<string, string>)[l];
            const body = (n.body as Record<string, string>)[l];
            return (
              <li key={n.id} className={n.read_at ? "p-4" : "bg-brand/5 p-4"}>
                <OpenNotification id={n.id} href={n.link}>
                  <p className="flex items-center gap-2 text-sm font-semibold">
                    {!n.read_at ? (
                      <span
                        className="size-2 rounded-full bg-brand"
                        aria-hidden="true"
                      />
                    ) : null}
                    {title}
                    {!n.read_at ? (
                      <span className="sr-only">{t("unread")}</span>
                    ) : null}
                  </p>
                  {body ? (
                    <p className="text-sm text-muted-foreground">{body}</p>
                  ) : null}
                  <p className="mt-1 text-xs text-muted-foreground">
                    {format.relativeTime(new Date(n.created_at))}
                  </p>
                </OpenNotification>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
