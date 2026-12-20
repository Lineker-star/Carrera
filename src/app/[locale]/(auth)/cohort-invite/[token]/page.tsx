import { getTranslations, setRequestLocale } from "next-intl/server";
import { AcceptInviteButton } from "@/features/academy/cohort-forms";
import { requireUser } from "@/server/auth/guards";

export default async function CohortInvitePage({
  params,
}: PageProps<"/[locale]/cohort-invite/[token]">) {
  const { locale, token } = await params;
  setRequestLocale(locale);
  await requireUser(`/cohort-invite/${token}`);
  const t = await getTranslations("academy.cohorts");
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">{t("inviteTitle")}</h1>
      <p className="text-muted-foreground">{t("inviteBody")}</p>
      <AcceptInviteButton token={token} />
    </div>
  );
}
