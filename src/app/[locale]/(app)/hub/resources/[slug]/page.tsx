import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getLocale, getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { requireOnboardedUser } from "@/server/auth/guards";
import { getResource } from "@/server/queries/hub";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/hub/resources/[slug]">): Promise<Metadata> {
  const { locale, slug } = await params;
  const loc = locale === "en" ? "en" : "fr";
  const r = await getResource(slug);
  return { title: r?.title[loc] ?? "Carreraa", robots: { index: false } };
}

export default async function ResourcePage({
  params,
}: PageProps<"/[locale]/hub/resources/[slug]">) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  await requireOnboardedUser(`/hub/resources/${slug}`);
  const loc = (await getLocale()) === "en" ? "en" : "fr";
  const [t, r] = await Promise.all([
    getTranslations("hub.resources"),
    getResource(slug),
  ]);
  if (!r) notFound();
  return (
    <article className="space-y-4">
      <Link
        href="/hub"
        className="inline-flex min-h-11 items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        {t("back")}
      </Link>
      <h1 className="text-2xl font-bold">{r.title[loc]}</h1>
      <p className="text-muted-foreground">{r.summary[loc]}</p>
      <div className="space-y-3 rounded-xl border bg-card p-4 text-sm leading-relaxed whitespace-pre-wrap">
        {r.body[loc]}
      </div>
    </article>
  );
}
