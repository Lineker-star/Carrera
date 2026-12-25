import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ONBOARDING_TOTAL } from "@/features/onboarding/constants";
import { OnboardingWizard } from "@/features/onboarding/wizard";
import { redirect } from "@/i18n/navigation";
import { requireUser } from "@/server/auth/guards";
import { getOnboardingState } from "@/server/queries/onboarding";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/onboarding">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "onboarding" });
  return { title: t("meta") };
}

export default async function OnboardingPage({
  params,
  searchParams,
}: PageProps<"/[locale]/onboarding">) {
  const { locale } = await params;
  const sp = await searchParams;
  const editStep =
    sp.edit === "1"
      ? Math.min(Math.max(Number(sp.step) || 1, 1), ONBOARDING_TOTAL)
      : null;
  setRequestLocale(locale);
  const user = await requireUser("/onboarding");
  const state = await getOnboardingState(user.id);
  if (editStep === null && state.profile.onboarding_step >= ONBOARDING_TOTAL)
    redirect({ href: "/dashboard", locale });

  return (
    <OnboardingWizard
      initial={{
        step: editStep ?? state.profile.onboarding_step + 1,
        locale: state.profile.locale === "en" ? "en" : "fr",
        personas: state.personas.filter((p) => p !== "instructor"),
        region: state.profile.region ?? "",
        city: state.profile.city ?? "",
        skills: state.skills,
        goals: state.profile.goals ?? [],
        cvName: state.cv?.original_name ?? null,
      }}
    />
  );
}
