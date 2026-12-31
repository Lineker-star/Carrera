import {
  Briefcase,
  Building2,
  GraduationCap,
  LifeBuoy,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import type { Metadata } from "next";
import {
  getFormatter,
  getTranslations,
  setRequestLocale,
} from "next-intl/server";
import { ContactForm } from "@/features/support/contact-form";
import { ClientMessages } from "@/i18n/client-messages-provider";
import { Link } from "@/i18n/navigation";
import { getCurrentUser } from "@/server/auth/guards";
import { listPublicFaqs } from "@/server/queries/admin";
import { myTickets } from "@/server/queries/support";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/help">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "help" });
  return { title: t("title"), description: t("subtitle") };
}

const GUIDES = [
  ["start", "/sign-in", UserRound],
  ["jobs", "/openings", Briefcase],
  ["courses", "/courses", GraduationCap],
  ["employers", "/org/new", Building2],
  ["safety", "/legal/community", ShieldCheck],
] as const;

export default async function HelpPage({
  params,
}: PageProps<"/[locale]/help">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const l = locale === "en" ? "en" : "fr";
  const user = await getCurrentUser();
  const [t, format, faqs, tickets] = await Promise.all([
    getTranslations("help"),
    getFormatter(),
    listPublicFaqs(),
    user ? myTickets(user.id) : Promise.resolve([]),
  ]);
  const name =
    typeof user?.user_metadata?.full_name === "string"
      ? user.user_metadata.full_name
      : "";
  return (
    <div className="mx-auto max-w-3xl space-y-10 px-4 py-8 md:py-12">
      <header className="space-y-2">
        <LifeBuoy className="size-8 text-primary" aria-hidden="true" />
        <h1 className="text-2xl font-bold sm:text-4xl">{t("title")}</h1>
        <p className="text-muted-foreground">{t("subtitle")}</p>
      </header>

      {tickets.length > 0 ? (
        <section aria-labelledby="mine-h" className="space-y-3">
          <h2 id="mine-h" className="text-xl font-bold">
            {t("mine")}
          </h2>
          <ul className="space-y-3">
            {tickets.map((k) => (
              <li
                key={k.id}
                className="space-y-2 rounded-2xl border bg-card p-4 text-sm"
              >
                <p className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold">
                    {t(`form.topics.${k.topic}`)}
                  </span>
                  <span className="text-muted-foreground">
                    {t(`status.${k.status}`)} ·{" "}
                    {format.dateTime(new Date(k.created_at), {
                      dateStyle: "medium",
                    })}
                  </span>
                </p>
                <p className="line-clamp-3 whitespace-pre-line text-muted-foreground">
                  {k.message}
                </p>
                {k.reply ? (
                  <p className="rounded-xl bg-muted p-3 whitespace-pre-line">
                    {k.reply}
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section aria-labelledby="guides-h" className="space-y-3">
        <h2 id="guides-h" className="text-xl font-bold">
          {t("guides")}
        </h2>
        <ul className="grid gap-3 sm:grid-cols-2">
          {GUIDES.map(([key, href, Icon]) => (
            <li key={key}>
              <Link
                href={href}
                className="flex h-full card-hover gap-3 rounded-2xl border bg-card p-4"
              >
                <Icon
                  className="mt-0.5 size-5 shrink-0 text-primary"
                  aria-hidden="true"
                />
                <span>
                  <span className="block font-semibold">
                    {t(`guide.${key}.title`)}
                  </span>
                  <span className="block text-sm text-muted-foreground">
                    {t(`guide.${key}.body`)}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {faqs.length > 0 ? (
        <section aria-labelledby="faq-h" className="space-y-3">
          <h2 id="faq-h" className="text-xl font-bold">
            {t("faq")}
          </h2>
          <div className="divide-y rounded-2xl border bg-card">
            {faqs.map((q) => (
              <details key={q.id} className="group px-4 py-2">
                <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 font-medium [&::-webkit-details-marker]:hidden">
                  {q.question[l]}
                  <span
                    aria-hidden="true"
                    className="text-xl text-muted-foreground transition-transform group-open:rotate-45"
                  >
                    +
                  </span>
                </summary>
                <p className="pb-3 text-sm text-muted-foreground">
                  {q.answer[l]}
                </p>
              </details>
            ))}
          </div>
        </section>
      ) : null}

      <section aria-labelledby="contact-h" id="contact" className="space-y-3">
        <div>
          <h2 id="contact-h" className="text-xl font-bold">
            {t("contact")}
          </h2>
          <p className="text-sm text-muted-foreground">{t("contactBody")}</p>
        </div>
        <ClientMessages ns={["help.form"]}>
          <ContactForm defaults={{ name, email: user?.email ?? "" }} />
        </ClientMessages>
      </section>
    </div>
  );
}
