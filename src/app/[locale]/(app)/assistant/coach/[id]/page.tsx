import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import {
  DeleteInterviewButton,
  InterviewSession,
  SummaryCard,
} from "@/features/assistant/coach-forms";
import { Link } from "@/i18n/navigation";
import { getAiStatus, getInterview } from "@/server/queries/ai";

export default async function InterviewPage({
  params,
}: PageProps<"/[locale]/assistant/coach/[id]">) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [t, iv, status] = await Promise.all([
    getTranslations("assistant.coach"),
    getInterview(id),
    getAiStatus(),
  ]);
  if (!iv) notFound();
  return (
    <div className="space-y-6">
      <Link
        href="/assistant/coach"
        className="text-sm text-muted-foreground hover:underline"
      >
        {t("back")}
      </Link>
      <h2 className="text-xl font-semibold">
        {t("sessionTitle", { role: iv.role })}
      </h2>
      {iv.summary ? <SummaryCard s={iv.summary} /> : null}
      <InterviewSession
        id={iv.id}
        questions={iv.questions}
        answers={iv.answers}
        done={iv.status === "done"}
        disabled={!status.configured || status.used >= status.limit}
      />
      <DeleteInterviewButton id={iv.id} />
    </div>
  );
}
