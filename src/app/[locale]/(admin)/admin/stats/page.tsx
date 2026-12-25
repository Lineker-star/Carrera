import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  getFormatter,
  getTranslations,
  setRequestLocale,
} from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { requirePlatformRole } from "@/server/auth/guards";
import { getAdminStats, type AdminStats } from "@/server/queries/admin-mgmt";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/admin/stats">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "admin.stats" });
  return { title: t("title"), robots: { index: false } };
}

const RANGES = [7, 30, 90] as const;
const GROUPS: { key: string; items: (keyof AdminStats["totals"])[] }[] = [
  {
    key: "people",
    items: ["users", "active_30d", "profiles_complete", "open_to_work"],
  },
  {
    key: "work",
    items: ["orgs", "orgs_verified", "jobs_published", "applications"],
  },
  {
    key: "learning",
    items: ["courses_published", "enrollments", "completions"],
  },
  {
    key: "community",
    items: [
      "posts",
      "connections",
      "messages",
      "recommendations",
      "ai_conversations",
    ],
  },
];
const SERIES = ["signups", "applications", "enrollments", "posts"] as const;

export default async function AdminStatsPage({
  params,
  searchParams,
}: PageProps<"/[locale]/admin/stats">) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requirePlatformRole(["admin", "moderator", "support", "finance"]);
  const sp = await searchParams;
  const raw = Number(Array.isArray(sp.days) ? sp.days[0] : sp.days);
  const days = (RANGES as readonly number[]).includes(raw) ? raw : 30;
  const [t, format, stats] = await Promise.all([
    getTranslations("admin.stats"),
    getFormatter(),
    getAdminStats(days),
  ]);
  if (!stats) notFound();
  const n = (v: number) => format.number(v);
  const pct = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 100) : 0);
  const rates = [
    ["complete", pct(stats.totals.profiles_complete, stats.totals.users)],
    ["active", pct(stats.totals.active_30d, stats.totals.users)],
    ["completion", pct(stats.totals.completions, stats.totals.enrollments)],
    ["verified", pct(stats.totals.orgs_verified, stats.totals.orgs)],
  ] as const;
  const personaMax = Math.max(1, ...Object.values(stats.personas));
  const cityMax = Math.max(1, ...stats.cities.map((c) => c.count));
  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-bold">{t("title")}</h1>
        <nav aria-label={t("range")} className="flex gap-2">
          {RANGES.map((r) => (
            <Link
              key={r}
              href={`/admin/stats?days=${r}`}
              aria-current={days === r ? "page" : undefined}
              className={`min-h-11 rounded-full border px-4 py-2 text-sm font-medium ${days === r ? "border-brand bg-brand text-brand-foreground" : "hover:bg-muted"}`}
            >
              {t("lastDays", { count: r })}
            </Link>
          ))}
        </nav>
      </div>

      <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {rates.map(([k, v]) => (
          <div key={k} className="rounded-xl border bg-card p-4">
            <dt className="text-sm text-muted-foreground">{t(`rate.${k}`)}</dt>
            <dd className="text-3xl font-bold tabular-nums">{v}%</dd>
          </div>
        ))}
      </dl>

      {GROUPS.map((g) => (
        <section
          key={g.key}
          aria-labelledby={`g-${g.key}`}
          className="space-y-3"
        >
          <h2 id={`g-${g.key}`} className="text-lg font-semibold">
            {t(`group.${g.key}`)}
          </h2>
          <ul className="grid grid-cols-2 gap-3 lg:grid-cols-5">
            {g.items.map((k) => (
              <li key={k} className="rounded-xl border bg-card p-4">
                <span className="block text-2xl font-bold tabular-nums">
                  {n(stats.totals[k])}
                </span>
                <span className="text-sm text-muted-foreground">
                  {t(`total.${k}`)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ))}

      <section aria-labelledby="trend-h" className="space-y-4">
        <h2 id="trend-h" className="text-lg font-semibold">
          {t("trends", { count: days })}
        </h2>
        <div className="grid gap-4 md:grid-cols-2">
          {SERIES.map((key) => {
            const max = Math.max(1, ...stats.series.map((d) => d[key]));
            const sum = stats.series.reduce((a, d) => a + d[key], 0);
            return (
              <figure
                key={key}
                className="space-y-2 rounded-xl border bg-card p-4"
              >
                <figcaption className="flex items-baseline justify-between">
                  <span className="font-medium">{t(`series.${key}`)}</span>
                  <span className="text-sm text-muted-foreground tabular-nums">
                    {t("sum", { count: n(sum) })}
                  </span>
                </figcaption>
                <ol className="flex h-28 items-end gap-px" aria-hidden="false">
                  {stats.series.map((d) => (
                    <li
                      key={d.day}
                      className="flex h-full flex-1 items-end"
                      title={`${format.dateTime(new Date(d.day), { month: "short", day: "numeric" })}: ${d[key]}`}
                    >
                      <span
                        className="w-full rounded-t bg-brand"
                        style={{
                          height: `${Math.max(d[key] ? 6 : 2, (d[key] / max) * 100)}%`,
                          opacity: d[key] ? 1 : 0.25,
                        }}
                        role="img"
                        aria-label={t("bar", {
                          date: format.dateTime(new Date(d.day), {
                            month: "short",
                            day: "numeric",
                          }),
                          count: d[key],
                        })}
                      />
                    </li>
                  ))}
                </ol>
              </figure>
            );
          })}
        </div>
      </section>

      <div className="grid gap-6 md:grid-cols-2">
        <section aria-labelledby="persona-h" className="space-y-2">
          <h2 id="persona-h" className="text-lg font-semibold">
            {t("personas")}
          </h2>
          {Object.keys(stats.personas).length === 0 ? (
            <p className="text-sm text-muted-foreground">{t("none")}</p>
          ) : (
            <ul className="space-y-2">
              {Object.entries(stats.personas)
                .sort((a, b) => b[1] - a[1])
                .map(([k, v]) => (
                  <li key={k} className="flex items-center gap-3 text-sm">
                    <span className="w-28 shrink-0">
                      {t.has(`persona.${k}` as never)
                        ? t(`persona.${k}` as never)
                        : k}
                    </span>
                    <span
                      className="h-3 rounded bg-brand"
                      style={{
                        width: `${Math.max(3, (v / personaMax) * 100)}%`,
                      }}
                      aria-hidden="true"
                    />
                    <span className="tabular-nums">{n(v)}</span>
                  </li>
                ))}
            </ul>
          )}
        </section>
        <section aria-labelledby="city-h" className="space-y-2">
          <h2 id="city-h" className="text-lg font-semibold">
            {t("cities")}
          </h2>
          {stats.cities.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t("none")}</p>
          ) : (
            <ul className="space-y-2">
              {stats.cities.map((c) => (
                <li key={c.city} className="flex items-center gap-3 text-sm">
                  <span className="w-28 shrink-0 truncate">{c.city}</span>
                  <span
                    className="h-3 rounded bg-brand"
                    style={{
                      width: `${Math.max(3, (c.count / cityMax) * 100)}%`,
                    }}
                    aria-hidden="true"
                  />
                  <span className="tabular-nums">{n(c.count)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
