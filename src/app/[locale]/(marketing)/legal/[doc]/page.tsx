import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { publicEnv } from "@/lib/env";
import { LEGAL_DOCS, LEGAL_VERSION, type LegalDoc } from "@/lib/legal";

const isDoc = (v: string): v is LegalDoc =>
  (LEGAL_DOCS as readonly string[]).includes(v);

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/legal/[doc]">): Promise<Metadata> {
  const { locale, doc } = await params;
  if (!isDoc(doc)) return {};
  const t = await getTranslations({ locale, namespace: "legal" });
  return {
    title: t(`${doc}.title`),
    description: t(`${doc}.summary`),
    alternates: { canonical: `/${locale}/legal/${doc}` },
  };
}

type Section = { h: string; p: string[] };

export default async function LegalDocPage({
  params,
}: PageProps<"/[locale]/legal/[doc]">) {
  const { locale, doc } = await params;
  setRequestLocale(locale);
  if (!isDoc(doc)) notFound();
  const t = await getTranslations("legal");
  const sections = t.raw(`${doc}.sections`) as Section[];
  const email = publicEnv().NEXT_PUBLIC_SUPPORT_EMAIL;
  return (
    <article className="mx-auto max-w-3xl space-y-8 px-4 py-12">
      <header className="space-y-2">
        <p className="text-sm">
          <Link href="/legal" className="underline">
            {t("meta.back")}
          </Link>
        </p>
        <h1 className="text-3xl font-bold">{t(`${doc}.title`)}</h1>
        <p className="text-sm text-muted-foreground">
          {t("meta.updated", { version: LEGAL_VERSION })}
        </p>
        <p
          role="note"
          className="rounded-lg border bg-muted/50 p-3 text-sm text-muted-foreground"
        >
          {t("meta.draftNote")}
        </p>
      </header>
      {sections.map((s, i) => (
        <section key={s.h} aria-labelledby={`s${i}`} className="space-y-2">
          <h2 id={`s${i}`} className="text-xl font-semibold">
            {i + 1}. {s.h}
          </h2>
          {s.p.map((para) => (
            <p key={para} className="leading-relaxed">
              {para}
            </p>
          ))}
        </section>
      ))}
      {email ? (
        <p className="text-sm">
          {t.rich("meta.contact", {
            address: email,
            email: (chunks) => (
              <a className="underline" href={`mailto:${email}`}>
                {chunks}
              </a>
            ),
          })}
        </p>
      ) : null}
    </article>
  );
}

export function generateStaticParams() {
  return LEGAL_DOCS.map((doc) => ({ doc }));
}
