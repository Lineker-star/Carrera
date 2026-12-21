import { CalendarDays } from "lucide-react";
import type { Metadata } from "next";
import {
  getFormatter,
  getTranslations,
  setRequestLocale,
} from "next-intl/server";
import { EmptyState } from "@/components/brand/empty-state";
import {
  CancelEventButton,
  CreateEventForm,
  RsvpButtons,
} from "@/features/network/event-parts";
import { PersonName } from "@/features/network/post-parts";
import { requireOnboardedUser } from "@/server/auth/guards";
import { listEvents, listGroups } from "@/server/queries/network";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/network/events">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "network.events" });
  return { title: t("title"), robots: { index: false } };
}

export default async function EventsPage({
  params,
}: PageProps<"/[locale]/network/events">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const { user } = await requireOnboardedUser("/network/events");
  const [t, format, events, groups] = await Promise.all([
    getTranslations("network.events"),
    getFormatter(),
    listEvents(),
    listGroups(),
  ]);
  const mine = groups
    .filter((g) => g.joined)
    .map((g) => ({ id: g.id, name: g.name }));
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">{t("title")}</h1>
      {events.length === 0 ? (
        <EmptyState
          icon={CalendarDays}
          title={t("emptyTitle")}
          description={t("emptyBody")}
        />
      ) : (
        <ul className="grid gap-3 lg:grid-cols-2">
          {events.map((e) => (
            <li key={e.id} className="space-y-2 rounded-xl border bg-card p-4">
              <h2 className="text-base font-semibold">{e.title}</h2>
              <p className="text-sm text-muted-foreground">
                <time dateTime={e.starts_at}>
                  {format.dateTime(new Date(e.starts_at), {
                    dateStyle: "full",
                    timeStyle: "short",
                    timeZone: "Africa/Douala",
                  })}
                </time>
                {" · "}
                {e.mode === "online" ? t("online") : e.location}
                {e.group_name ? ` · ${e.group_name}` : ""}
              </p>
              {e.description ? (
                <p className="text-sm whitespace-pre-wrap">{e.description}</p>
              ) : null}
              <p className="text-xs text-muted-foreground">
                {t("hostedBy")} <PersonName person={e.host} /> ·{" "}
                {t("goingCount", { count: e.going })}
                {e.capacity
                  ? ` · ${t("capacityOf", { count: e.capacity })}`
                  : ""}
              </p>
              {e.mode === "online" && e.url && e.my_status === "going" ? (
                <a
                  href={e.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-11 items-center text-sm font-medium text-brand-text underline"
                >
                  {t("joinLink")}
                </a>
              ) : null}
              <div className="flex flex-wrap items-center gap-2">
                <RsvpButtons eventId={e.id} status={e.my_status} />
                {e.host_id === user.id ? (
                  <CancelEventButton eventId={e.id} />
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}
      <CreateEventForm groups={mine} />
    </div>
  );
}
