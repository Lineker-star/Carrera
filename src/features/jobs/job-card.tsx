import { BadgeCheck, MapPin, Share2 } from "lucide-react";
import { getFormatter, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { publicEnv } from "@/lib/env";
import { formatSalary } from "./format";

export type JobCardData = {
  id: string;
  title: string;
  type: string;
  workplace: string;
  city: string | null;
  org_name: string;
  org_verified: boolean;
  published_at?: string | null;
  salary_min_minor?: number | null;
  salary_max_minor?: number | null;
  salary_visible?: boolean;
  currency?: string;
  salary_period?: string;
  match_score?: number | null;
  match?: {
    score: number;
    matched: number;
    partial: number;
    missing: number;
    total: number;
    semantic: boolean;
  } | null;
  status?: string;
  featured?: boolean;
};

const FRESH_MS = 3 * 24 * 3600 * 1000;
/** Posted in the last three days. Kept outside the component so render stays pure. */
function isFresh(iso?: string | null): boolean {
  return (
    Boolean(iso) && Date.now() - new Date(iso as string).getTime() < FRESH_MS
  );
}

export async function JobCard({
  job,
  action,
}: {
  job: JobCardData;
  action?: React.ReactNode;
}) {
  const [t, format] = await Promise.all([
    getTranslations("jobs"),
    getFormatter(),
  ]);
  const salary =
    job.salary_visible !== undefined
      ? formatSalary(
          {
            salary_min_minor: job.salary_min_minor ?? null,
            salary_max_minor: job.salary_max_minor ?? null,
            currency: job.currency ?? "XAF",
            salary_visible: job.salary_visible,
          },
          (n, c) =>
            format.number(n, {
              style: "currency",
              currency: c,
              maximumFractionDigits: 0,
            }),
        )
      : null;
  const score =
    typeof job.match?.score === "number"
      ? job.match.score
      : typeof job.match_score === "number"
        ? job.match_score
        : null;
  return (
    <li className="card-hover rounded-xl border bg-card p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          {isFresh(job.published_at) ? (
            <p className="me-1 mb-1 inline-flex items-center gap-1 rounded-full bg-brand/15 px-2 py-0.5 text-xs font-semibold text-brand-text">
              <span
                aria-hidden="true"
                className="size-1.5 animate-pulse rounded-full bg-brand motion-reduce:animate-none"
              />
              {t("new")}
            </p>
          ) : null}
          {job.featured ? (
            <p className="mb-1 inline-block rounded-full bg-highlight/20 px-2 py-0.5 text-xs font-semibold text-foreground">
              {t("featured")}
            </p>
          ) : null}
          <h2 className="text-lg font-semibold">
            <Link href={`/j/${job.id}`} className="hover:underline">
              {job.title}
            </Link>
          </h2>
          <p className="flex flex-wrap items-center gap-1 text-sm text-muted-foreground">
            <span>{job.org_name}</span>
            {job.org_verified ? (
              <span className="inline-flex items-center gap-0.5 text-brand-text">
                <BadgeCheck className="size-4" aria-hidden="true" />
                <span className="sr-only">{t("verifiedEmployer")}</span>
              </span>
            ) : null}
          </p>
        </div>
        {score !== null ? (
          <span
            className="shrink-0 rounded-full bg-brand/15 px-2.5 py-1 text-xs font-semibold text-brand-text"
            aria-label={t("matchAria", { score })}
          >
            {score}%
          </span>
        ) : null}
        <a
          href={`https://wa.me/?text=${encodeURIComponent(
            `${t("shareText", { title: job.title, org: job.org_name })} ${publicEnv().NEXT_PUBLIC_SITE_URL}/j/${job.id}`,
          )}`}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={t("shareWhatsapp")}
          className="-me-2 -mt-2 grid size-11 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-muted active:bg-muted"
        >
          <Share2 className="size-[1.15rem]" aria-hidden="true" />
        </a>
      </div>
      <ul className="mt-3 flex flex-wrap gap-2 text-xs">
        <li className="rounded-full bg-muted px-2 py-1">
          {t(`types.${job.type}`)}
        </li>
        <li className="rounded-full bg-muted px-2 py-1">
          {t(`workplaces.${job.workplace}`)}
        </li>
        {job.city ? (
          <li className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-1">
            <MapPin className="size-3" aria-hidden="true" />
            {job.city}
          </li>
        ) : null}
        {salary ? (
          <li className="rounded-full bg-muted px-2 py-1">{salary}</li>
        ) : null}
        {job.status && job.status !== "published" ? (
          <li className="rounded-full bg-destructive/10 px-2 py-1 text-destructive">
            {t(`status.${job.status}`)}
          </li>
        ) : null}
      </ul>
      {job.match && job.match.total > 0 ? (
        <p className="mt-2 text-xs text-muted-foreground">
          {t("matchExplain", {
            matched: job.match.matched,
            total: job.match.total,
          })}
          {job.match.partial > 0
            ? ` · ${t("matchPartial", { count: job.match.partial })}`
            : ""}
          {job.match.semantic ? ` · ${t("matchSemantic")}` : ""}
        </p>
      ) : null}
      {action ? <div className="mt-3">{action}</div> : null}
    </li>
  );
}
