import { Sparkles } from "lucide-react";
import type { Metadata } from "next";
import {
  getFormatter,
  getTranslations,
  setRequestLocale,
} from "next-intl/server";
import { EmptyState } from "@/components/brand/empty-state";
import { AiSettingsForm } from "@/features/admin/ai-settings-form";
import { aiProviderName, modelId } from "@/server/ai/provider";
import { getAiSettingsView } from "@/server/queries/ai-settings";
import { requirePlatformRole } from "@/server/auth/guards";
import { serverEnv } from "@/server/env";
import { aiUsageSummary } from "@/server/queries/ai";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/admin/ai">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "assistant.admin" });
  return { title: t("title") };
}

const usd = (micro: number) => micro / 1_000_000;

export default async function AdminAiPage({
  params,
}: PageProps<"/[locale]/admin/ai">) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requirePlatformRole(["admin", "finance"]);
  const [t, format, summary, view, provider, chatModel, fastModel] =
    await Promise.all([
      getTranslations("assistant.admin"),
      getFormatter(),
      aiUsageSummary(30),
      getAiSettingsView(),
      aiProviderName(),
      modelId("chat"),
      modelId("fast"),
    ]);
  const budget = view.budgetUsd ?? serverEnv().AI_MONTHLY_BUDGET_USD;
  const fmtUsd = (micro: number) =>
    format.number(usd(micro), {
      style: "currency",
      currency: "USD",
      maximumFractionDigits: 4,
    });
  const month = summary ? usd(summary.month_cost_micro_usd) : 0;
  const pct = Math.min(100, Math.round((month / budget) * 100));
  const maxDay = Math.max(
    1,
    ...(summary?.by_day.map((d) => Number(d.calls)) ?? [1]),
  );
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">{t("title")}</h1>
        <p className="mt-1 text-muted-foreground">
          {provider
            ? t("provider", {
                provider,
                chat: chatModel,
                fast: fastModel,
              })
            : t("notConfigured")}
        </p>
      </div>
      <AiSettingsForm view={view} />
      {!summary || summary.totals.calls === 0 ? (
        <EmptyState
          icon={Sparkles}
          title={t("emptyTitle")}
          description={t("emptyBody")}
        />
      ) : (
        <>
          <section
            aria-labelledby="budget"
            className="space-y-2 rounded-xl border bg-card p-4"
          >
            <h2 id="budget" className="font-semibold">
              {t("budget")}
            </h2>
            <p className="text-sm">
              {t("budgetLine", {
                spent: format.number(month, {
                  style: "currency",
                  currency: "USD",
                }),
                budget: format.number(budget, {
                  style: "currency",
                  currency: "USD",
                }),
              })}
            </p>
            <div
              className="h-3 rounded-full bg-muted"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={pct}
              aria-label={t("budget")}
            >
              <div
                className={
                  pct >= 90
                    ? "h-3 rounded-full bg-destructive"
                    : "h-3 rounded-full bg-brand"
                }
                style={{ width: `${pct}%` }}
              />
            </div>
          </section>
          <dl className="grid grid-cols-2 gap-3 md:grid-cols-5">
            {[
              [t("calls"), format.number(summary.totals.calls)],
              [t("cost"), fmtUsd(summary.totals.cost_micro_usd)],
              [
                t("tokens"),
                format.number(
                  Number(summary.totals.input_tokens) +
                    Number(summary.totals.output_tokens),
                ),
              ],
              [t("users"), format.number(summary.totals.users)],
              [t("errors"), format.number(summary.totals.errors)],
            ].map(([k, v]) => (
              <div key={k} className="rounded-xl border bg-card p-3">
                <dt className="text-xs text-muted-foreground">{k}</dt>
                <dd className="text-xl font-semibold">{v}</dd>
              </div>
            ))}
          </dl>
          <section aria-labelledby="days" className="space-y-2">
            <h2 id="days" className="font-semibold">
              {t("byDay")}
            </h2>
            <ul className="space-y-1">
              {summary.by_day.map((d) => (
                <li key={d.day} className="flex items-center gap-3 text-sm">
                  <span className="w-24 shrink-0 text-muted-foreground">
                    {d.day}
                  </span>
                  <span
                    className="h-3 rounded bg-brand"
                    style={{
                      width: `${Math.max(2, (Number(d.calls) / maxDay) * 100)}%`,
                    }}
                    aria-hidden="true"
                  />
                  <span>
                    {t("dayLine", {
                      calls: Number(d.calls),
                      cost: fmtUsd(Number(d.cost_micro_usd)),
                    })}
                  </span>
                </li>
              ))}
            </ul>
          </section>
          <div className="grid gap-6 md:grid-cols-2">
            {(
              [
                [
                  "byFeature",
                  summary.by_feature.map((f) => ({
                    k: f.feature,
                    calls: f.calls,
                    cost: f.cost_micro_usd,
                  })),
                ],
                [
                  "byModel",
                  summary.by_model.map((m) => ({
                    k: m.model,
                    calls: m.calls,
                    cost: m.cost_micro_usd,
                  })),
                ],
              ] as const
            ).map(([title, rows]) => (
              <section
                key={title}
                aria-labelledby={title}
                className="space-y-2"
              >
                <h2 id={title} className="font-semibold">
                  {t(title)}
                </h2>
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-start text-muted-foreground">
                      <th scope="col" className="py-1 text-start font-medium">
                        {t("name")}
                      </th>
                      <th scope="col" className="py-1 text-end font-medium">
                        {t("calls")}
                      </th>
                      <th scope="col" className="py-1 text-end font-medium">
                        {t("cost")}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r) => (
                      <tr key={r.k} className="border-t">
                        <th scope="row" className="py-1 text-start font-normal">
                          {r.k}
                        </th>
                        <td className="py-1 text-end">{Number(r.calls)}</td>
                        <td className="py-1 text-end">
                          {fmtUsd(Number(r.cost))}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
