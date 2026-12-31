import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  getFormatter,
  getTranslations,
  setRequestLocale,
} from "next-intl/server";
import {
  Briefcase,
  CheckCircle2,
  GraduationCap,
  Handshake,
  LifeBuoy,
  Megaphone,
  ShieldAlert,
  Users,
  type LucideIcon,
} from "lucide-react";
import { Link } from "@/i18n/navigation";
import { countOpenTickets } from "@/server/queries/support";
import { getPartnerStats } from "@/server/queries/partner-listings";
import { requirePlatformRole } from "@/server/auth/guards";
import { getKpis, type Kpis } from "@/server/queries/admin";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/admin">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "admin.dashboard" });
  return { title: t("title"), robots: { index: false } };
}

type Kpi = Exclude<keyof Kpis, "signups_by_day">;

/** Work waiting for a human, most urgent first. */
const QUEUES = [
  ["orgs_pending", "/admin/orgs", Users],
  ["jobs_review", "/admin/jobs", Briefcase],
  ["courses_review", "/admin/courses", GraduationCap],
  ["reports_open", "/admin/reports", ShieldAlert],
] as const satisfies readonly (readonly [Kpi, string, LucideIcon])[];

const GROUPS: {
  key: string;
  cards: readonly (readonly [Kpi, string | null])[];
}[] = [
  {
    key: "people",
    cards: [
      ["users_total", "/admin/users"],
      ["users_7d", "/admin/users"],
      ["users_suspended", "/admin/users"],
      ["orgs_verified", "/admin/orgs"],
    ],
  },
  {
    key: "work",
    cards: [
      ["jobs_published", "/admin/jobs"],
      ["applications_7d", null],
      ["courses_published", "/admin/courses"],
      ["enrollments_7d", null],
    ],
  },
  { key: "activity", cards: [["messages_7d", null]] },
];

const ACTIONS: [string, string, LucideIcon][] = [
  ["postJob", "/admin/partners#pj-h", Handshake],
  ["addCourse", "/admin/partners#pc-h", GraduationCap],
  ["studio", "/studio", GraduationCap],
  ["announce", "/admin/announcements", Megaphone],
];

export default async function AdminDashboardPage({
  params,
}: PageProps<"/[locale]/admin">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const { roles } = await requirePlatformRole([
    "admin",
    "moderator",
    "support",
    "finance",
  ]);
  const [t, format, kpis, partners, openTickets] = await Promise.all([
    getTranslations("admin.dashboard"),
    getFormatter(),
    getKpis(),
    roles.some((r) => r === "admin" || r === "moderator")
      ? getPartnerStats()
      : Promise.resolve(null),
    countOpenTickets(),
  ]);
  if (!kpis) notFound();
  const max = Math.max(1, ...kpis.signups_by_day.map((d) => d.count));
  const queues = [
    ...QUEUES.map(([key, href, Icon]) => ({ key, href, Icon, n: kpis[key] })),
    {
      key: "support_open" as const,
      href: "/admin/support",
      Icon: LifeBuoy,
      n: openTickets,
    },
  ];
  const waiting = queues.reduce((sum, q) => sum + q.n, 0);
  const isAdmin = roles.includes("admin");
  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold sm:text-3xl">{t("title")}</h1>
        <p className="mt-1 text-muted-foreground">
          {waiting > 0 ? t("waiting", { count: waiting }) : t("allClear")}
        </p>
      </div>

      <section aria-labelledby="queues" className="space-y-3">
        <h2 id="queues" className="text-lg font-semibold">
          {t("needsAttention")}
        </h2>
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
          {queues.map(({ key, href, Icon, n }) => {
            return (
              <li key={key}>
                <Link
                  href={href}
                  className={
                    "flex h-full min-h-11 card-hover flex-col gap-1 rounded-2xl border p-4 " +
                    (n > 0 ? "border-highlight bg-highlight/10" : "bg-card")
                  }
                >
                  <span className="flex items-center justify-between">
                    <Icon className="size-5 text-primary" aria-hidden="true" />
                    {n === 0 ? (
                      <CheckCircle2
                        className="size-4 text-success"
                        aria-hidden="true"
                      />
                    ) : null}
                  </span>
                  <span className="text-3xl font-bold tabular-nums">
                    {format.number(n)}
                  </span>
                  <span className="text-sm text-muted-foreground">
                    {t(key)}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      {isAdmin ? (
        <section aria-labelledby="actions" className="space-y-3">
          <h2 id="actions" className="text-lg font-semibold">
            {t("quickActions")}
          </h2>
          <ul className="hscroll sm:grid sm:grid-cols-2 lg:grid-cols-4">
            {ACTIONS.map(([key, href, Icon]) => (
              <li key={key} className="w-[70%] shrink-0 sm:w-auto">
                <Link
                  href={href}
                  className="flex min-h-14 card-hover items-center gap-3 rounded-2xl border bg-card p-4 text-sm font-semibold"
                >
                  <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
                    <Icon className="size-5" aria-hidden="true" />
                  </span>
                  {t(`actions.${key}`)}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {partners ? (
        <section aria-labelledby="partners" className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <h2 id="partners" className="text-lg font-semibold">
              {t("partners.title")}
            </h2>
            {isAdmin ? (
              <Link
                href="/admin/partners"
                className="text-sm font-medium text-primary underline"
              >
                {t("partners.manage")}
              </Link>
            ) : null}
          </div>
          <ul className="grid grid-cols-3 gap-3">
            {(
              [
                ["acadexxa", partners.courses],
                ["services", partners.services],
                ["jobs", partners.jobs],
              ] as const
            ).map(([k, n]) => (
              <li key={k} className="rounded-2xl border bg-card p-3 sm:p-4">
                <span className="block text-2xl font-bold tabular-nums">
                  {format.number(n)}
                </span>
                <span className="text-xs text-muted-foreground sm:text-sm">
                  {t(`partners.${k}`)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {GROUPS.map((g) => (
        <section
          key={g.key}
          aria-labelledby={`g-${g.key}`}
          className="space-y-3"
        >
          <h2 id={`g-${g.key}`} className="text-lg font-semibold">
            {t(`groups.${g.key}`)}
          </h2>
          <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {g.cards.map(([key, href]) => {
              const body = (
                <>
                  <span className="block text-2xl font-bold tabular-nums sm:text-3xl">
                    {format.number(kpis[key])}
                  </span>
                  <span className="text-sm text-muted-foreground">
                    {t(key)}
                  </span>
                </>
              );
              return (
                <li key={key}>
                  {href ? (
                    <Link
                      href={href}
                      className="block h-full min-h-11 card-hover rounded-2xl border bg-card p-4"
                    >
                      {body}
                    </Link>
                  ) : (
                    <div className="h-full rounded-2xl border bg-card p-4">
                      {body}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      ))}

      <section aria-labelledby="signups" className="space-y-3">
        <h2 id="signups" className="text-lg font-semibold">
          {t("signups")}
        </h2>
        <ol className="flex h-40 items-end gap-0.5 rounded-2xl border bg-card p-3 sm:gap-1 sm:p-4">
          {kpis.signups_by_day.map((d) => (
            <li
              key={d.day}
              className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1"
            >
              <span className="text-[10px] text-muted-foreground tabular-nums">
                {d.count}
              </span>
              <span
                className="w-full rounded-t bg-brand"
                style={{ height: `${Math.max(4, (d.count / max) * 100)}%` }}
                role="img"
                aria-label={t("signupBar", {
                  date: format.dateTime(new Date(d.day), {
                    month: "short",
                    day: "numeric",
                  }),
                  count: d.count,
                })}
              />
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
