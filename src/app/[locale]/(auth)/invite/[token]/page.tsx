import { getTranslations, setRequestLocale } from "next-intl/server";
import { AcceptInvite } from "@/features/orgs/org-forms";
import { Link } from "@/i18n/navigation";
import { requireUser } from "@/server/auth/guards";
import { createClient } from "@/server/supabase/server";

export default async function InvitePage({
  params,
}: PageProps<"/[locale]/invite/[token]">) {
  const { locale, token } = await params;
  setRequestLocale(locale);
  await requireUser(`/invite/${token}`);
  const t = await getTranslations("org.invite");
  const r = await getTranslations("org.roles");

  const supabase = await createClient();
  const { data } = await supabase.rpc("get_invite_preview", { p_token: token });
  const preview = data?.[0];

  if (!preview || !preview.valid) {
    const reason = preview?.reason ?? "not_found";
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-bold">{t("invalidTitle")}</h1>
        <p className="text-muted-foreground">{t(`reasons.${reason}`)}</p>
        <Link href="/settings" className="text-sm underline">
          {t("home")}
        </Link>
      </div>
    );
  }
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">
        {t("title", { org: preview.org_name ?? "" })}
      </h1>
      <p className="text-muted-foreground">
        {t("body", { role: r(preview.role as "member") })}
      </p>
      <AcceptInvite token={token} />
    </div>
  );
}
