import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { CreateCourseForm } from "@/features/academy/studio-forms";
import { Link } from "@/i18n/navigation";
import { requireOnboardedUser } from "@/server/auth/guards";
import { listMyCourses } from "@/server/queries/academy";
import { listMyOrgs } from "@/server/queries/orgs";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/studio">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "academy.studio" });
  return { title: t("title") };
}

export default async function StudioPage({
  params,
}: PageProps<"/[locale]/studio">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const { user } = await requireOnboardedUser("/studio");
  const [t, courses, orgs] = await Promise.all([
    getTranslations("academy.studio"),
    listMyCourses(user.id),
    listMyOrgs(user.id),
  ]);
  const ownable = orgs
    .filter(
      (o) =>
        o.role === "owner" || o.role === "admin" || o.role === "instructor",
    )
    .map((o) => ({ id: o.id, name: o.name }));
  return (
    <div className="mx-auto max-w-3xl space-y-8 p-4 md:p-8">
      <header>
        <h1 className="text-2xl font-bold">{t("title")}</h1>
        <p className="mt-1 text-muted-foreground">{t("intro")}</p>
        <p className="mt-2 text-sm">
          <Link href="/studio/earnings" className="underline">
            {t("earnings")}
          </Link>
        </p>
      </header>
      <section aria-labelledby="mine" className="space-y-3">
        <h2 id="mine" className="text-lg font-semibold">
          {t("myCourses")}
        </h2>
        {courses.length === 0 ? (
          <p className="rounded-xl border border-dashed p-6 text-sm text-muted-foreground">
            {t("empty")}
          </p>
        ) : (
          <ul className="space-y-2">
            {courses.map((c) => (
              <li
                key={c.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-card p-4"
              >
                <div>
                  <Link
                    href={`/studio/${c.id}`}
                    className="font-semibold hover:underline"
                  >
                    {c.title}
                  </Link>
                  <p className="text-xs text-muted-foreground">
                    {t(`status.${c.status}`)} ·{" "}
                    {t("learners", { count: c.enrollment_count })}
                  </p>
                </div>
                <Link
                  href={`/studio/${c.id}/learners`}
                  className="text-sm underline"
                >
                  {t("analytics")}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section aria-labelledby="new" className="space-y-3">
        <h2 id="new" className="text-lg font-semibold">
          {t("new")}
        </h2>
        <CreateCourseForm orgs={ownable} />
      </section>
    </div>
  );
}
