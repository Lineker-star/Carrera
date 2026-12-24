import { Users } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { EmptyState } from "@/components/brand/empty-state";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PersonActions } from "@/features/network/people-actions";
import { PersonName } from "@/features/network/post-parts";
import { requireOnboardedUser } from "@/server/auth/guards";
import {
  getMyNetwork,
  getPeopleYouMayKnow,
  searchPeople,
  type Person,
} from "@/server/queries/network";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/network/people">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "network.people" });
  return { title: t("title"), robots: { index: false } };
}

function PersonRow({
  person,
  children,
}: {
  person: Person;
  children: React.ReactNode;
}) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 p-4">
      <div className="min-w-0 text-sm">
        <PersonName person={person} />
        {person.headline ? (
          <span className="block truncate text-xs text-muted-foreground">
            {person.headline}
          </span>
        ) : null}
      </div>
      {children}
    </li>
  );
}

export default async function PeoplePage({
  params,
  searchParams,
}: PageProps<"/[locale]/network/people">) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requireOnboardedUser("/network/people");
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.slice(0, 80) : "";
  const [t, mine, results, suggestions] = await Promise.all([
    getTranslations("network.people"),
    getMyNetwork(),
    q ? searchPeople(q) : Promise.resolve([]),
    q ? Promise.resolve([]) : getPeopleYouMayKnow(8),
  ]);
  const connected = new Set(mine.connections.map((c) => c.id));
  const sent = new Set(mine.outgoing.map((c) => c.id));
  const received = new Set(mine.incoming.map((c) => c.id));
  const relOf = (id: string) =>
    connected.has(id)
      ? "connected"
      : sent.has(id)
        ? "sent"
        : received.has(id)
          ? "received"
          : "none";
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">{t("title")}</h1>
      <form role="search" className="flex gap-2">
        <label htmlFor="people-q" className="sr-only">
          {t("searchLabel")}
        </label>
        <Input
          id="people-q"
          name="q"
          defaultValue={q}
          placeholder={t("searchPlaceholder")}
          className="min-h-11 min-w-0 flex-1"
        />
        <Button type="submit" className="min-h-11 shrink-0">
          {t("search")}
        </Button>
      </form>
      {q ? (
        <section aria-labelledby="results-h" className="space-y-2">
          <h2 id="results-h" className="text-lg font-semibold">
            {t("results")}
          </h2>
          {results.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t("noResults")}</p>
          ) : (
            <ul className="divide-y rounded-xl border bg-card">
              {results.map((r) => (
                <PersonRow key={r.id} person={r}>
                  <PersonActions
                    userId={r.id}
                    relation={r.relation}
                    following={r.following}
                  />
                </PersonRow>
              ))}
            </ul>
          )}
        </section>
      ) : null}
      {suggestions.length > 0 ? (
        <section aria-labelledby="pymk-h" className="space-y-2">
          <h2 id="pymk-h" className="text-lg font-semibold">
            {t("suggested")}
          </h2>
          <ul className="divide-y rounded-xl border bg-card">
            {suggestions.map((p) => (
              <PersonRow key={p.id} person={p}>
                <span className="text-xs text-muted-foreground">
                  {p.mutual > 0
                    ? t("mutual", { count: p.mutual })
                    : t("sharedSkills", { count: p.shared_skills })}
                </span>
                <PersonActions userId={p.id} relation="none" />
              </PersonRow>
            ))}
          </ul>
        </section>
      ) : null}
      {mine.incoming.length > 0 ? (
        <section aria-labelledby="incoming-h" className="space-y-2">
          <h2 id="incoming-h" className="text-lg font-semibold">
            {t("incoming")}
          </h2>
          <ul className="divide-y rounded-xl border bg-card">
            {mine.incoming.map((p) => (
              <PersonRow key={p.id} person={p}>
                <PersonActions userId={p.id} relation="received" />
              </PersonRow>
            ))}
          </ul>
        </section>
      ) : null}
      {mine.outgoing.length > 0 ? (
        <section aria-labelledby="outgoing-h" className="space-y-2">
          <h2 id="outgoing-h" className="text-lg font-semibold">
            {t("outgoing")}
          </h2>
          <ul className="divide-y rounded-xl border bg-card">
            {mine.outgoing.map((p) => (
              <PersonRow key={p.id} person={p}>
                <PersonActions userId={p.id} relation="sent" />
              </PersonRow>
            ))}
          </ul>
        </section>
      ) : null}
      <section aria-labelledby="conn-h" className="space-y-2">
        <h2 id="conn-h" className="text-lg font-semibold">
          {t("connections", { count: mine.connections.length })}
        </h2>
        {mine.connections.length === 0 ? (
          <EmptyState
            icon={Users}
            title={t("emptyTitle")}
            description={t("emptyBody")}
          />
        ) : (
          <ul className="divide-y rounded-xl border bg-card">
            {mine.connections.map((p) => (
              <PersonRow key={p.id} person={p}>
                <PersonActions userId={p.id} relation="connected" />
              </PersonRow>
            ))}
          </ul>
        )}
      </section>
      {mine.following.length > 0 ? (
        <section aria-labelledby="following-h" className="space-y-2">
          <h2 id="following-h" className="text-lg font-semibold">
            {t("followingTitle")}
          </h2>
          <ul className="divide-y rounded-xl border bg-card">
            {mine.following.map((p) => (
              <PersonRow key={p.id} person={p}>
                <PersonActions userId={p.id} relation={relOf(p.id)} following />
              </PersonRow>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
