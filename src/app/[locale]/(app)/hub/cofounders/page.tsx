import { Handshake } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { EmptyState } from "@/components/brand/empty-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { IntroForm } from "@/features/hub/intro-parts";
import { CofounderForm } from "@/features/hub/profile-forms";
import { requireOnboardedUser } from "@/server/auth/guards";
import {
  listCofounders,
  myCofounderProfile,
  myStartups,
} from "@/server/queries/hub";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/hub/cofounders">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "hub.cofounders" });
  return { title: t("title"), robots: { index: false } };
}

export default async function CofoundersPage({
  params,
  searchParams,
}: PageProps<"/[locale]/hub/cofounders">) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requireOnboardedUser("/hub/cofounders");
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.slice(0, 80) : "";
  const [t, people, mine, startups] = await Promise.all([
    getTranslations("hub.cofounders"),
    listCofounders(q),
    myCofounderProfile(),
    myStartups(),
  ]);
  const mineStartups = startups.map((s) => ({ id: s.id, name: s.name }));
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">{t("title")}</h1>
      <form role="search" className="flex gap-2">
        <label htmlFor="cf-q" className="sr-only">
          {t("searchLabel")}
        </label>
        <Input
          id="cf-q"
          name="q"
          defaultValue={q}
          placeholder={t("searchPlaceholder")}
          className="min-h-11 min-w-0 flex-1"
        />
        <Button type="submit" className="min-h-11 shrink-0">
          {t("search")}
        </Button>
      </form>
      {people.length === 0 ? (
        <EmptyState
          icon={Handshake}
          title={t("emptyTitle")}
          description={t("emptyBody")}
        />
      ) : (
        <ul className="grid gap-3 lg:grid-cols-2">
          {people.map((p) => (
            <li key={p.id} className="space-y-2 rounded-xl border bg-card p-4">
              <h2 className="font-semibold">{p.name ?? t("unknownMember")}</h2>
              <p className="text-sm">{p.headline}</p>
              {p.bio ? (
                <p className="text-sm text-muted-foreground">{p.bio}</p>
              ) : null}
              <p className="flex flex-wrap gap-1">
                <Badge variant="secondary">
                  {t(`commitments.${p.commitment}`)}
                </Badge>
                {p.sector ? <Badge variant="outline">{p.sector}</Badge> : null}
                {p.skills.map((s) => (
                  <Badge key={s} variant="outline">
                    {s}
                  </Badge>
                ))}
              </p>
              <IntroForm
                kind="cofounder"
                toUserId={p.id}
                startups={mineStartups}
              />
            </li>
          ))}
        </ul>
      )}
      <CofounderForm profile={mine} />
    </div>
  );
}
