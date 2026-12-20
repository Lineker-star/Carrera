import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  getFormatter,
  getTranslations,
  setRequestLocale,
} from "next-intl/server";
import { Badge } from "@/components/ui/badge";
import { Money } from "@/features/gigs/money";
import {
  CancelQuoteButton,
  ClientQuoteResponse,
  MilestoneActions,
  ReviewForm,
  SubmitQuoteForm,
} from "@/features/gigs/quote-parts";
import { PersonName } from "@/features/network/post-parts";
import { Link } from "@/i18n/navigation";
import { requireOnboardedUser } from "@/server/auth/guards";
import { getGigQuote } from "@/server/queries/gigs";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/gigs/quotes/[id]">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "gigs.quote" });
  return { title: t("detailTitle"), robots: { index: false } };
}

export default async function QuotePage({
  params,
}: PageProps<"/[locale]/gigs/quotes/[id]">) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  const { user } = await requireOnboardedUser(`/gigs/quotes/${id}`);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [t, tm, format, q] = await Promise.all([
    getTranslations("gigs.quote"),
    getTranslations("gigs.milestone"),
    getFormatter(),
    getGigQuote(id),
  ]);
  if (!q) notFound();
  const iAmWorker = q.worker_id === user.id;
  const released = q.milestones.some((m) => m.status === "released");
  const reviewed = q.reviews.some((r) => r.reviewer_id === user.id);
  const open = ["requested", "quoted", "accepted"].includes(q.status);
  const untouched = q.milestones.every((m) =>
    ["draft", "pending"].includes(m.status),
  );
  return (
    <div className="space-y-4">
      <Link
        href="/gigs/quotes"
        className="inline-flex min-h-11 items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        {t("back")}
      </Link>
      <header className="space-y-2 rounded-xl border bg-card p-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <h1 className="text-xl font-bold">{q.listing_title}</h1>
          <Badge variant="secondary">{t(`status.${q.status}`)}</Badge>
        </div>
        <p className="text-sm text-muted-foreground">
          {t("client")}: <PersonName person={q.client} /> · {t("worker")}:{" "}
          <PersonName person={q.worker} />
        </p>
        <p className="text-sm whitespace-pre-wrap">{q.brief}</p>
        {q.total_minor ? (
          <p className="text-sm font-semibold">
            {t("total")}: <Money amount={q.total_minor} currency={q.currency} />
            {q.delivery_days
              ? ` · ${t("inDays", { count: q.delivery_days })}`
              : ""}
          </p>
        ) : null}
        {q.note ? (
          <p className="text-sm text-muted-foreground">{q.note}</p>
        ) : null}
      </header>

      {iAmWorker && (q.status === "requested" || q.status === "quoted") ? (
        <SubmitQuoteForm quoteId={q.id} initial={q.milestones} />
      ) : null}
      {!iAmWorker && q.status === "quoted" ? (
        <ClientQuoteResponse quoteId={q.id} />
      ) : null}
      {!iAmWorker && q.status === "requested" ? (
        <p className="text-sm text-muted-foreground">{t("waitingForQuote")}</p>
      ) : null}

      {q.milestones.length > 0 && q.status !== "requested" ? (
        <section aria-labelledby="ms-h" className="space-y-3">
          <h2 id="ms-h" className="text-lg font-semibold">
            {tm("title")}
          </h2>
          <p className="rounded-lg bg-muted p-3 text-xs text-muted-foreground">
            {t("escrowNote")}
          </p>
          <ol className="space-y-3">
            {q.milestones.map((m) => (
              <li
                key={m.id}
                className="space-y-2 rounded-xl border bg-card p-4"
                data-testid="milestone"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold">
                    {m.position}. {m.title}
                  </span>
                  <span className="text-sm">
                    <Money amount={m.amount_minor} currency={q.currency} />
                    {" · "}
                    <Badge variant="outline">{tm(`status.${m.status}`)}</Badge>
                  </span>
                </div>
                {m.delivery_note ? (
                  <p className="text-sm text-muted-foreground">
                    {tm("deliveryNote")}: {m.delivery_note}
                  </p>
                ) : null}
                {m.delivered_at ? (
                  <p className="text-xs text-muted-foreground">
                    {format.dateTime(new Date(m.delivered_at), {
                      dateStyle: "medium",
                      timeZone: "Africa/Douala",
                    })}
                  </p>
                ) : null}
                {m.status === "disputed" ? (
                  <p className="text-sm text-destructive">
                    {tm("underReview")}
                  </p>
                ) : null}
                {q.status === "accepted" || q.status === "completed" ? (
                  <MilestoneActions
                    quoteId={q.id}
                    milestone={m}
                    iAmClient={!iAmWorker}
                  />
                ) : null}
              </li>
            ))}
          </ol>
        </section>
      ) : null}

      {open && untouched ? <CancelQuoteButton quoteId={q.id} /> : null}
      {released && !reviewed ? <ReviewForm quoteId={q.id} /> : null}
    </div>
  );
}
