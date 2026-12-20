import { CalendarPlus } from "lucide-react";
import { notFound } from "next/navigation";
import {
  getFormatter,
  getTranslations,
  setRequestLocale,
} from "next-intl/server";
import { buttonVariants } from "@/components/ui/button";
import { MessageApplicationButton } from "@/features/messages/message-button";
import { WithdrawButton } from "@/features/jobs/job-actions";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { requireOnboardedUser } from "@/server/auth/guards";
import { getMyApplication } from "@/server/queries/jobs";

export default async function ApplicationPage({
  params,
}: PageProps<"/[locale]/applications/[id]">) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  await requireOnboardedUser(`/applications/${id}`);
  const data = await getMyApplication(id);
  if (!data) notFound();
  const [t, ts, tj, format] = await Promise.all([
    getTranslations("jobs.applications"),
    getTranslations("jobs.pipeline"),
    getTranslations("jobs"),
    getFormatter(),
  ]);
  const { application: a, job } = data;
  const active = !["hired", "rejected", "withdrawn"].includes(a.status);
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <header className="space-y-1">
        <Link
          href="/applications"
          className="text-sm text-muted-foreground hover:underline"
        >
          {t("back")}
        </Link>
        <h1 className="text-2xl font-bold">{job.title}</h1>
        <p className="text-muted-foreground">{job.org_name}</p>
        <p className="flex flex-wrap items-center gap-3 text-sm">
          <span className="rounded-full bg-muted px-3 py-1 font-semibold">
            {ts(a.status)}
          </span>
          {a.match_score != null ? (
            <span>{tj("matchAria", { score: a.match_score })}</span>
          ) : null}
          <Link href={`/j/${job.id}`} className="underline">
            {t("viewJob")}
          </Link>
        </p>
      </header>

      <section aria-labelledby="timeline" className="space-y-3">
        <h2 id="timeline" className="text-lg font-semibold">
          {t("timeline")}
        </h2>
        <ol className="space-y-3 border-s-2 ps-4">
          {data.events.map((e, i) => (
            <li key={i} className="relative">
              <span
                className="absolute -start-[1.4rem] top-1.5 size-2.5 rounded-full bg-brand"
                aria-hidden="true"
              />
              <p className="text-sm font-medium">
                {e.kind === "status_change" && e.to
                  ? ts(e.to)
                  : e.kind === "interview"
                    ? t("interviewEvent")
                    : e.kind}
              </p>
              {e.body ? (
                <p className="text-sm text-muted-foreground">{e.body}</p>
              ) : null}
              <p className="text-xs text-muted-foreground">
                {format.dateTime(new Date(e.created_at), {
                  dateStyle: "medium",
                  timeStyle: "short",
                })}
              </p>
            </li>
          ))}
        </ol>
      </section>

      {data.interviews.length ? (
        <section aria-labelledby="iv" className="space-y-3">
          <h2 id="iv" className="text-lg font-semibold">
            {t("interviews")}
          </h2>
          <ul className="space-y-2">
            {data.interviews.map((i) => (
              <li key={i.id} className="rounded-xl border bg-card p-4 text-sm">
                <p className="font-medium">
                  {format.dateTime(new Date(i.scheduled_at), {
                    dateStyle: "full",
                    timeStyle: "short",
                    timeZone: "Africa/Douala",
                  })}
                  {i.status === "cancelled" ? (
                    <span className="ms-2 text-destructive">
                      {t("cancelled")}
                    </span>
                  ) : null}
                </p>
                <p className="text-muted-foreground">
                  {t(`modes.${i.mode}`)} ·{" "}
                  {t("minutes", { count: i.duration_min })}
                  {i.location ? ` · ${i.location}` : ""}
                </p>
                {i.status === "scheduled" ? (
                  <a
                    href={`/api/ics/${i.id}`}
                    className={cn(
                      buttonVariants({ variant: "outline", size: "sm" }),
                      "mt-2 min-h-11",
                    )}
                  >
                    <CalendarPlus aria-hidden="true" />
                    {t("addToCalendar")}
                  </a>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {a.cover_letter ? (
        <section aria-labelledby="cover" className="space-y-1">
          <h2 id="cover" className="text-lg font-semibold">
            {t("cover")}
          </h2>
          <p className="text-sm whitespace-pre-line">{a.cover_letter}</p>
        </section>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <MessageApplicationButton applicationId={id} />
        {active ? <WithdrawButton applicationId={id} /> : null}
      </div>
    </div>
  );
}
