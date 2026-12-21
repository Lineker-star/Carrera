import { Search } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { EmptyState } from "@/components/brand/empty-state";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Link } from "@/i18n/navigation";
import { requireOnboardedUser } from "@/server/auth/guards";
import { globalSearch } from "@/server/queries/search";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/search">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "search" });
  return { title: t("title"), robots: { index: false } };
}

function Section({
  title,
  more,
  children,
}: {
  title: string;
  more: string;
  children: React.ReactNode;
}) {
  return (
    <section className="space-y-2">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="text-lg font-semibold">{title}</h2>
        <Link
          href={more}
          className="min-h-11 content-center text-sm font-medium text-primary underline-offset-4 hover:underline"
        >
          {title}
        </Link>
      </div>
      <ul className="divide-y rounded-2xl border bg-card shadow-soft">
        {children}
      </ul>
    </section>
  );
}

function Row({
  href,
  title,
  sub,
}: {
  href: string;
  title: string;
  sub?: string | null;
}) {
  return (
    <li>
      <Link href={href} className="block space-y-0.5 p-4 hover:bg-muted/50">
        <span className="block text-sm font-semibold">{title}</span>
        {sub ? (
          <span className="block text-xs text-muted-foreground">{sub}</span>
        ) : null}
      </Link>
    </li>
  );
}

export default async function SearchPage({
  params,
  searchParams,
}: PageProps<"/[locale]/search">) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requireOnboardedUser("/search");
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.slice(0, 80) : "";
  const [t, res] = await Promise.all([
    getTranslations("search"),
    globalSearch(q),
  ]);
  const enc = encodeURIComponent(res?.query ?? q);
  const total = res
    ? res.jobs.length +
      res.courses.length +
      res.people.length +
      res.questions.length +
      res.mentors.length
    : 0;
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">{t("title")}</h1>
      <form role="search" className="flex gap-2">
        <label htmlFor="global-q" className="sr-only">
          {t("label")}
        </label>
        <Input
          id="global-q"
          name="q"
          defaultValue={q}
          autoFocus
          placeholder={t("placeholder")}
          className="min-h-11 min-w-0 flex-1"
        />
        <Button type="submit" className="min-h-11 shrink-0">
          {t("submit")}
        </Button>
      </form>
      {!res ? (
        <EmptyState
          icon={Search}
          title={t("hintTitle")}
          description={t("hintBody")}
        />
      ) : total === 0 ? (
        <EmptyState
          icon={Search}
          title={t("noneTitle")}
          description={t("noneBody", { q: res.query })}
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          {res.jobs.length > 0 ? (
            <Section title={t("jobs")} more={`/jobs?q=${enc}`}>
              {res.jobs.map((j) => (
                <Row
                  key={j.id}
                  href={`/j/${j.id}`}
                  title={j.title}
                  sub={[j.org_name, j.city].filter(Boolean).join(" · ")}
                />
              ))}
            </Section>
          ) : null}
          {res.courses.length > 0 ? (
            <Section title={t("courses")} more={`/courses?q=${enc}`}>
              {res.courses.map((c) => (
                <Row
                  key={c.id}
                  href={`/courses/${c.slug}`}
                  title={c.title}
                  sub={c.subtitle ?? c.instructor_name}
                />
              ))}
            </Section>
          ) : null}
          {res.people.length > 0 ? (
            <Section title={t("people")} more={`/network/people?q=${enc}`}>
              {res.people.map((p) => (
                <Row
                  key={p.id}
                  href={p.handle ? `/u/${p.handle}` : "/network/people"}
                  title={p.name ?? p.handle ?? "—"}
                  sub={p.headline}
                />
              ))}
            </Section>
          ) : null}
          {res.mentors.length > 0 ? (
            <Section title={t("mentors")} more={`/network/mentors?q=${enc}`}>
              {res.mentors.map((m) => (
                <Row
                  key={m.id}
                  href="/network/mentors"
                  title={m.name ?? "—"}
                  sub={m.headline}
                />
              ))}
            </Section>
          ) : null}
          {res.questions.length > 0 ? (
            <Section
              title={t("questions")}
              more={`/network/questions?q=${enc}`}
            >
              {res.questions.map((r) => (
                <Row
                  key={r.id}
                  href={`/network/questions/${r.id}`}
                  title={r.title}
                />
              ))}
            </Section>
          ) : null}
        </div>
      )}
    </div>
  );
}
