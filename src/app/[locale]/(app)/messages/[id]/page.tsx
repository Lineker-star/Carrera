import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Thread } from "@/features/messages/thread";
import { Link } from "@/i18n/navigation";
import { requireOnboardedUser } from "@/server/auth/guards";
import { getConversation } from "@/server/queries/messages";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/messages/[id]">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "messages" });
  return { title: t("title"), robots: { index: false } };
}

export default async function ConversationPage({
  params,
}: PageProps<"/[locale]/messages/[id]">) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  const { user } = await requireOnboardedUser(`/messages/${id}`);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [t, convo] = await Promise.all([
    getTranslations("messages"),
    getConversation(id),
  ]);
  if (!convo) notFound();
  const { info, messages } = convo;
  const iAmApplicant = info.applicant_id === user.id;
  const name = iAmApplicant
    ? (info.org_name ?? t("unknownPerson"))
    : (info.applicant_name ?? info.other_name ?? t("unknownPerson"));
  const otherId = info.other_id;
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-4">
      <Link
        href="/messages"
        className="inline-flex min-h-11 items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4 rtl:rotate-180" aria-hidden="true" />
        {t("back")}
      </Link>
      <header>
        <h1 className="text-xl font-bold">{name}</h1>
        {info.job_title ? (
          <p className="text-sm text-muted-foreground">{info.job_title}</p>
        ) : null}
      </header>
      <Thread
        conversationId={info.id}
        userId={user.id}
        initial={messages}
        othersReadAt={info.others_read_at}
        otherId={otherId}
        blockedByMe={info.i_blocked}
        blockedMe={info.blocked_me}
      />
    </div>
  );
}
