import type { Metadata } from "next";
import { getLocale, getTranslations, setRequestLocale } from "next-intl/server";
import { Badge } from "@/components/ui/badge";
import {
  FundingForm,
  InvestorDecision,
  ResourceForm,
  StartupModeration,
} from "@/features/hub/admin-forms";
import { requirePlatformRole } from "@/server/auth/guards";
import { createClient } from "@/server/supabase/server";
import {
  investorApplications,
  listFunding,
  listResources,
} from "@/server/queries/hub";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/admin/hub">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "hub.admin" });
  return { title: t("title") };
}

export default async function AdminHubPage({
  params,
}: PageProps<"/[locale]/admin/hub">) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requirePlatformRole(["admin", "moderator"]);
  const loc = (await getLocale()) === "en" ? "en" : "fr";
  const supabase = await createClient();
  const [t, resources, funding, apps, startups] = await Promise.all([
    getTranslations("hub.admin"),
    listResources(true),
    listFunding(true),
    investorApplications(),
    supabase
      .from("startups")
      .select("id, name, slug, status")
      .order("created_at", { ascending: false })
      .limit(50),
  ]);
  return (
    <div className="space-y-8">
      <h1 className="text-3xl font-bold">{t("title")}</h1>
      <section aria-labelledby="inv-h" className="space-y-3">
        <h2 id="inv-h" className="text-xl font-semibold">
          {t("investorQueue")}
        </h2>
        {apps.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("noApplications")}</p>
        ) : (
          <ul className="space-y-3">
            {apps.map((a) => (
              <li
                key={a.id}
                className="space-y-2 rounded-xl border bg-card p-4"
              >
                <p className="font-semibold">
                  {a.firm} · {a.person.name ?? "—"}
                </p>
                <p className="text-sm text-muted-foreground">{a.bio}</p>
                {a.website ? <p className="text-sm">{a.website}</p> : null}
                <InvestorDecision userId={a.id} />
              </li>
            ))}
          </ul>
        )}
      </section>
      <section aria-labelledby="st-h" className="space-y-3">
        <h2 id="st-h" className="text-xl font-semibold">
          {t("startups")}
        </h2>
        <ul className="space-y-2">
          {(startups.data ?? []).map((s) => (
            <li
              key={s.id}
              className="flex flex-wrap items-end justify-between gap-2 rounded-xl border bg-card p-3 text-sm"
            >
              <span className="font-medium">
                {s.name} <Badge variant="outline">{s.status}</Badge>
              </span>
              <StartupModeration
                id={s.id}
                status={s.status as "published" | "hidden"}
              />
            </li>
          ))}
        </ul>
      </section>
      <section aria-labelledby="res-h" className="space-y-3">
        <h2 id="res-h" className="text-xl font-semibold">
          {t("resources")}
        </h2>
        <ul className="divide-y rounded-xl border bg-card text-sm">
          {resources.map((r) => (
            <li key={r.id} className="flex justify-between gap-2 p-3">
              <span>{r.title[loc]}</span>
              <Badge variant={r.published ? "default" : "outline"}>
                {r.published ? t("live") : t("draft")}
              </Badge>
            </li>
          ))}
        </ul>
        <ResourceForm />
      </section>
      <section aria-labelledby="fund-h" className="space-y-3">
        <h2 id="fund-h" className="text-xl font-semibold">
          {t("funding")}
        </h2>
        <ul className="divide-y rounded-xl border bg-card text-sm">
          {funding.map((f) => (
            <li key={f.id} className="flex justify-between gap-2 p-3">
              <span>
                {f.title[loc]} · {f.organization}
              </span>
              <Badge variant={f.published ? "default" : "outline"}>
                {f.published ? t("live") : t("draft")}
              </Badge>
            </li>
          ))}
        </ul>
        <FundingForm />
      </section>
    </div>
  );
}
