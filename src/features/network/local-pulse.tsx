import { Briefcase, CalendarDays, Users } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { searchPublicJobs } from "@/server/queries/companies";
import { listEvents } from "@/server/queries/network";

/** "What's happening near you": live counts for the member's city, each a link into the community. */
export async function LocalPulse({
  city,
  people,
}: {
  city: string | null;
  people: number;
}) {
  const [t, jobs, events] = await Promise.all([
    getTranslations("network.pulse"),
    searchPublicJobs(undefined, 1, city ?? undefined).catch(() => null),
    listEvents().catch(() => []),
  ]);
  const tiles = [
    {
      href: city ? `/jobs?city=${encodeURIComponent(city)}` : "/jobs",
      Icon: Briefcase,
      n: jobs?.total ?? 0,
      label: city ? t("jobsIn", { city }) : t("jobs"),
    },
    {
      href: "/network/events",
      Icon: CalendarDays,
      n: events.length,
      label: t("events"),
    },
    {
      href: "/network/people",
      Icon: Users,
      n: people,
      label: t("people"),
    },
  ];
  return (
    <section aria-labelledby="pulse-h" className="space-y-2">
      <h2 id="pulse-h" className="flex items-center gap-2 text-lg font-bold">
        <span
          aria-hidden="true"
          className="size-2 animate-pulse rounded-full bg-brand motion-reduce:animate-none"
        />
        {city ? t("titleCity", { city }) : t("title")}
      </h2>
      <ul className="grid grid-cols-3 gap-2">
        {tiles.map(({ href, Icon, n, label }) => (
          <li key={label}>
            <Link
              href={href}
              className="flex h-full flex-col items-start gap-1 rounded-2xl border bg-card p-3 active:bg-muted"
            >
              <Icon className="size-5 text-brand-text" aria-hidden="true" />
              <span className="text-2xl leading-none font-extrabold">{n}</span>
              <span className="text-xs leading-tight text-muted-foreground">
                {label}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
