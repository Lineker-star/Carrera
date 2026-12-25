import { ClipboardList } from "lucide-react";
import type { Metadata } from "next";
import {
  getFormatter,
  getTranslations,
  setRequestLocale,
} from "next-intl/server";
import { EmptyState } from "@/components/brand/empty-state";
import { Link } from "@/i18n/navigation";
import { requireOnboardedUser } from "@/server/auth/guards";
import { listMyApplications } from "@/server/queries/jobs";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/applications">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "jobs.applications" });
  return { title: t("title") };
}

const STAGES = ["applied", "screening", "interview", "offer", "hired"] as const;
const CLOSED = ["rejected", "withdrawn"] as const;
const FILTERS = ["active", "all", ...STAGES, ...CLOSED] as const;
type Filter = (typeof FILTERS)[number];

export default async function ApplicationsPage({
  params,
  searchParams,
}: PageProps<"/[locale]/applications">) {
  const { locale } = await params;
  const sp = await searchParams;
  const raw = Array.isArray(sp.status) ? sp.status[0] : sp.status;
  const filter: Filter = (FILTERS as readonly string[]).includes(raw ?? "")
    ? (raw as Filter)
    : "active";
  setRequestLocale(locale);
  await requireOnboardedUser("/applications");
  const [t, ts, format, rows] = await Promise.all([
    getTranslations("jobs.applications"),
    getTranslations("jobs.pipeline"),
    getFormatter(),
    listMyApplications(),
  ]);
  const isClosed = (st: string) => (CLOSED as readonly string[]).includes(st);
  const count = (st: string) => rows.filter((r) => r.status === st).length;
  const activeCount = rows.filter((r) => !isClosed(r.status)).length;
  const shown = rows.filter((r) =>
    filter === "all"
      ? true
      : filter === "active"
        ? !isClosed(r.status)
        : r.status === filter,
  );
  const tabs: { key: Filter; n: number }[] = [
    { key: "active", n: activeCount },
    { key: "all", n: rows.length },
    ...CLOSED.map((k) => ({ key: k as Filter, n: count(k) })),
  ];
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">{t("title")}</h1>
      {rows.length > 0 ? (
        <>
          <ol
            aria-label={t("pipelineLabel")}
            className="grid grid-cols-2 gap-2 sm:grid-cols-5"
          >
            {STAGES.map((k) => (
              <li key={k}>
                <Link
                  href={`/applications?status=${k}`}
                  aria-current={filter === k ? "page" : undefined}
                  className={`block rounded-xl border p-3 text-center transition-colors hover:bg-muted ${filter === k ? "border-brand bg-muted" : "bg-card"}`}
                >
                  <span className="block text-2xl font-bold">{count(k)}</span>
                  <span className="text-xs text-muted-foreground">{ts(k)}</span>
                </Link>
              </li>
            ))}
          </ol>
          <nav aria-label={t("filterLabel")} className="flex flex-wrap gap-2">
            {tabs.map(({ key, n }) => (
              <Link
                key={key}
                href={`/applications?status=${key}`}
                aria-current={filter === key ? "page" : undefined}
                className={`rounded-full border px-3 py-1 text-sm font-medium ${filter === key ? "border-brand bg-brand text-brand-foreground" : "hover:bg-muted"}`}
              >
                {key === "active" || key === "all"
                  ? t(`filter.${key}`)
                  : ts(key)}{" "}
                <span className="opacity-70">{n}</span>
              </Link>
            ))}
          </nav>
        </>
      ) : null}
      {rows.length > 0 && shown.length === 0 ? (
        <p className="rounded-xl border bg-card p-6 text-center text-sm text-muted-foreground">
          {t("filterEmpty")}
        </p>
      ) : null}
      {rows.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title={t("emptyTitle")}
          description={t("emptyBody")}
        />
      ) : (
        <ul className="grid gap-3 lg:grid-cols-2">
          {shown.map((a) => (
            <li key={a.id} className="rounded-xl border bg-card p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <Link
                    href={`/applications/${a.id}`}
                    className="font-semibold hover:underline"
                  >
                    {a.job_title}
                  </Link>
                  <p className="text-sm text-muted-foreground">
                    {a.org_name} ·{" "}
                    {t("appliedOn", {
                      date: format.dateTime(new Date(a.created_at), {
                        dateStyle: "medium",
                      }),
                    })}
                  </p>
                </div>
                <span className="rounded-full bg-muted px-3 py-1 text-xs font-semibold">
                  {ts(a.status)}
                </span>
              </div>
              {a.next_interview ? (
                <p className="mt-2 text-sm text-brand-text">
                  {t("interviewOn", {
                    date: format.dateTime(new Date(a.next_interview), {
                      dateStyle: "medium",
                      timeStyle: "short",
                    }),
                  })}
                </p>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
