import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ApplyCvButton, DeleteCvButton } from "@/features/assistant/cv-forms";
import { Link } from "@/i18n/navigation";
import { getCvAnalysis } from "@/server/queries/ai";

export default async function CvResultPage({
  params,
}: PageProps<"/[locale]/assistant/cv/[id]">) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [t, a] = await Promise.all([
    getTranslations("assistant.cv"),
    getCvAnalysis(id),
  ]);
  if (!a) notFound();
  const overall = Math.round(
    (a.scores.clarity + a.scores.impact + a.scores.ats + a.scores.skills) / 4,
  );
  const rows = [
    ["clarity", a.scores.clarity],
    ["impact", a.scores.impact],
    ["ats", a.scores.ats],
    ["skills", a.scores.skills],
  ] as const;
  return (
    <div className="space-y-6">
      <Link
        href="/assistant/cv"
        className="text-sm text-muted-foreground hover:underline"
      >
        {t("back")}
      </Link>
      <header className="space-y-1">
        <h2 className="text-xl font-semibold">{a.fileName}</h2>
        <p
          className="text-3xl font-bold"
          aria-label={t("overall", { score: overall })}
        >
          {overall}
          <span className="text-base font-normal text-muted-foreground">
            /100
          </span>
        </p>
      </header>
      <section aria-labelledby="sc" className="space-y-2">
        <h3 id="sc" className="font-semibold">
          {t("scores")}
        </h3>
        <ul className="grid gap-2 sm:grid-cols-2">
          {rows.map(([k, v]) => (
            <li key={k} className="space-y-1 rounded-lg border p-3">
              <div className="flex justify-between text-sm">
                <span>{t(`score.${k}`)}</span>
                <span className="font-semibold">{v}</span>
              </div>
              <div className="h-2 rounded-full bg-muted" role="presentation">
                <div
                  className="h-2 rounded-full bg-brand"
                  style={{ width: `${v}%` }}
                />
              </div>
            </li>
          ))}
        </ul>
      </section>
      <section aria-labelledby="fb" className="space-y-2">
        <h3 id="fb" className="font-semibold">
          {t("feedback")}
        </h3>
        <ul className="space-y-2">
          {a.feedback.map((f, i) => (
            <li key={i} className="rounded-lg border p-3 text-sm">
              <span className="font-medium">{f.section}: </span>
              {f.suggestion}
            </li>
          ))}
        </ul>
      </section>
      <section aria-labelledby="ex" className="space-y-2">
        <h3 id="ex" className="font-semibold">
          {t("extracted")}
        </h3>
        {a.parsed.headline ? (
          <p className="text-sm">
            <span className="font-medium">{t("headline")}: </span>
            {a.parsed.headline}
          </p>
        ) : null}
        {a.parsed.skills.length ? (
          <ul className="flex flex-wrap gap-2">
            {a.parsed.skills.map((s) => (
              <li key={s} className="rounded-full border px-2 py-0.5 text-xs">
                {s}
              </li>
            ))}
          </ul>
        ) : null}
        {a.parsed.experiences.length ? (
          <ul className="list-disc ps-5 text-sm">
            {a.parsed.experiences.map((e, i) => (
              <li key={i}>
                {[e.title, e.company].filter(Boolean).join(" — ")}
                {e.start ? ` (${e.start}${e.end ? `–${e.end}` : ""})` : ""}
              </li>
            ))}
          </ul>
        ) : null}
      </section>
      <div className="flex flex-wrap gap-2">
        <ApplyCvButton id={a.id} applied={Boolean(a.appliedAt)} />
        <DeleteCvButton id={a.id} />
      </div>
      <p className="text-xs text-muted-foreground">{t("applyHint")}</p>
    </div>
  );
}
