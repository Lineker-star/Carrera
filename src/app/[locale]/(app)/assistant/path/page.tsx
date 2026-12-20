import { Route } from "lucide-react";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { EmptyState } from "@/components/brand/empty-state";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PathCoaching } from "@/features/assistant/path-actions";
import { Link } from "@/i18n/navigation";
import { computeSkillGap } from "@/server/ai/skill-gap";
import { requireUser } from "@/server/auth/guards";
import { getAiStatus } from "@/server/queries/ai";
import { createClient } from "@/server/supabase/server";

export default async function PathPage({
  params,
  searchParams,
}: PageProps<"/[locale]/assistant/path">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const l = locale === "en" ? "en" : "fr";
  const sp = await searchParams;
  const user = await requireUser("/assistant/path");
  const role = typeof sp.role === "string" ? sp.role.trim().slice(0, 80) : "";
  const jobId =
    typeof sp.job === "string" && /^[0-9a-f-]{36}$/i.test(sp.job) ? sp.job : "";
  const [t, status, supabase] = await Promise.all([
    getTranslations("assistant.path"),
    getAiStatus(),
    createClient(),
  ]);
  const gap =
    jobId || role.length >= 2
      ? await computeSkillGap(supabase, user.id, jobId ? { jobId } : { role })
      : null;
  const totalWeeks = gap?.path.reduce((a, c) => a + c.weeks, 0) ?? 0;
  return (
    <div className="space-y-6">
      <p className="text-sm text-muted-foreground">{t("intro")}</p>
      <form
        method="get"
        role="search"
        className="flex flex-wrap items-end gap-3"
      >
        <div className="min-w-56 flex-1 space-y-1">
          <Label htmlFor="pt-role">{t("role")}</Label>
          <Input
            id="pt-role"
            name="role"
            className="min-h-11"
            defaultValue={role}
            placeholder={t("rolePlaceholder")}
          />
        </div>
        <Button type="submit" className="min-h-11">
          {t("analyze")}
        </Button>
      </form>
      {gap === null ? (
        jobId || role ? (
          <p role="status" className="text-sm text-muted-foreground">
            {t("notFound")}
          </p>
        ) : null
      ) : gap.matched.length + gap.partial.length + gap.missing.length === 0 ? (
        <EmptyState
          icon={Route}
          title={t("noDataTitle")}
          description={t("noDataBody")}
        />
      ) : (
        <div className="space-y-6">
          <header>
            <h2 className="text-xl font-semibold">
              {t("resultTitle", { target: gap.target.label })}
            </h2>
            <p
              className="text-3xl font-bold"
              aria-label={t("readinessAria", { score: gap.readiness })}
            >
              {gap.readiness}%
              <span className="ms-2 text-base font-normal text-muted-foreground">
                {t("readiness")}
              </span>
            </p>
          </header>
          <div className="grid gap-4 md:grid-cols-3">
            {(
              [
                ["matched", gap.matched],
                ["partial", gap.partial],
                ["missing", gap.missing],
              ] as const
            ).map(([k, list]) => (
              <section
                key={k}
                aria-labelledby={`g-${k}`}
                className="space-y-2 rounded-xl border p-3"
              >
                <h3 id={`g-${k}`} className="font-semibold">
                  {t(`group.${k}`)} ({list.length})
                </h3>
                <ul className="space-y-1 text-sm">
                  {list.map((s) => (
                    <li key={s.id}>
                      {s.name[l]}{" "}
                      <span className="text-xs text-muted-foreground">
                        {t("levelNeed", { level: s.minLevel })}
                        {s.have
                          ? ` · ${t("levelHave", { level: s.have })}`
                          : ""}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
          <section aria-labelledby="lp" className="space-y-2">
            <h3 id="lp" className="text-lg font-semibold">
              {t("pathTitle")}
              {totalWeeks ? ` · ${t("totalWeeks", { weeks: totalWeeks })}` : ""}
            </h3>
            {gap.path.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                {gap.missing.length + gap.partial.length === 0
                  ? t("noGap")
                  : t("noCourses")}
              </p>
            ) : (
              <ol className="space-y-2">
                {gap.path.map((c, i) => (
                  <li key={c.id} className="rounded-xl border bg-card p-3">
                    <p className="font-semibold">
                      <span className="me-2 text-muted-foreground">
                        {i + 1}.
                      </span>
                      <Link
                        href={`/courses/${c.slug}`}
                        className="hover:underline"
                      >
                        {c.title}
                      </Link>
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {t("weeks", { weeks: c.weeks })}
                    </p>
                  </li>
                ))}
              </ol>
            )}
            {gap.uncovered.length && gap.path.length ? (
              <p className="text-sm text-muted-foreground">
                {t("uncovered", {
                  skills: gap.uncovered.map((s) => s.name[l]).join(", "),
                })}
              </p>
            ) : null}
          </section>
          <PathCoaching
            jobId={jobId || undefined}
            role={jobId ? undefined : role}
            disabled={!status.configured || status.used >= status.limit}
          />
        </div>
      )}
    </div>
  );
}
