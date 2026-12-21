import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  getFormatter,
  getTranslations,
  setRequestLocale,
} from "next-intl/server";
import { Badge } from "@/components/ui/badge";
import { PersonName } from "@/features/network/post-parts";
import {
  AnswerActions,
  AnswerForm,
  QuestionActions,
} from "@/features/network/qna-parts";
import { Link } from "@/i18n/navigation";
import { requireOnboardedUser } from "@/server/auth/guards";
import { getQuestion } from "@/server/queries/network";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/network/questions/[id]">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "network.qna" });
  return { title: t("title"), robots: { index: false } };
}

export default async function QuestionPage({
  params,
}: PageProps<"/[locale]/network/questions/[id]">) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  const { user } = await requireOnboardedUser(`/network/questions/${id}`);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [t, format, q] = await Promise.all([
    getTranslations("network.qna"),
    getFormatter(),
    getQuestion(id),
  ]);
  if (!q) notFound();
  const owner = q.author_id === user.id;
  return (
    <div className="space-y-4">
      <Link
        href="/network/questions"
        className="inline-flex min-h-11 items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        {t("back")}
      </Link>
      <article className="space-y-2 rounded-xl border bg-card p-4">
        <h1 className="text-xl font-bold">{q.title}</h1>
        <p className="text-xs text-muted-foreground">
          <PersonName person={q.author} /> ·{" "}
          {format.relativeTime(new Date(q.created_at))}
        </p>
        {q.body ? (
          <p className="text-sm break-words whitespace-pre-wrap">{q.body}</p>
        ) : null}
        <QuestionActions questionId={q.id} mine={owner} />
      </article>
      <section aria-labelledby="answers-h" className="space-y-3">
        <h2 id="answers-h" className="text-lg font-semibold">
          {t("answersCount", { count: q.answer_list.length })}
        </h2>
        <ul className="grid gap-3 lg:grid-cols-2">
          {q.answer_list.map((a) => (
            <li key={a.id} className="space-y-2 rounded-xl border bg-card p-4">
              {a.accepted ? <Badge>{t("acceptedAnswer")}</Badge> : null}
              <p className="text-sm break-words whitespace-pre-wrap">
                {a.body}
              </p>
              <p className="text-xs text-muted-foreground">
                <PersonName person={a.author} /> ·{" "}
                {format.relativeTime(new Date(a.created_at))}
              </p>
              <AnswerActions
                questionId={q.id}
                answerId={a.id}
                canAccept={owner}
                accepted={a.accepted}
                mine={a.author_id === user.id}
              />
            </li>
          ))}
        </ul>
        <AnswerForm questionId={q.id} />
      </section>
    </div>
  );
}
