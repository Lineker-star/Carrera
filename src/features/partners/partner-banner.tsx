import { ArrowUpRight, Briefcase, GraduationCap } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { buttonVariants } from "@/components/ui/button";
import { partnerUrl } from "@/lib/partners";
import { cn } from "@/lib/utils";

type Variant = "jobs" | "gigs" | "learn";

/** Link-out card to a partner platform: One Village for work and services, ACADEXXA for training. */
export async function PartnerBanner({
  variant,
  className,
}: {
  variant: Variant;
  className?: string;
}) {
  const t = await getTranslations(`partners.banner.${variant}`);
  const academy = variant === "learn";
  const href = academy
    ? partnerUrl("acadexxa", "/courses", "banner_learn")
    : partnerUrl("onevillage", "/", `banner_${variant}`);
  const Icon = academy ? GraduationCap : Briefcase;
  return (
    <aside
      aria-label={t("title")}
      className={cn(
        "relative flex flex-wrap items-center justify-between gap-4 overflow-hidden rounded-3xl bg-gradient-to-br from-navy-800 via-navy-700 to-teal-800 p-5 text-white shadow-soft md:p-6",
        className,
      )}
    >
      <div
        className="bg-aurora pointer-events-none absolute inset-0 opacity-60"
        aria-hidden="true"
      />
      <div className="relative flex min-w-0 flex-1 basis-60 gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-white/15">
          <Icon className="size-5" aria-hidden="true" />
        </span>
        <div className="min-w-0 space-y-0.5">
          <p className="font-semibold">{t("title")}</p>
          <p className="text-sm text-white/85">{t("body")}</p>
        </div>
      </div>
      <a
        href={href}
        target="_blank"
        rel="noopener"
        className={cn(buttonVariants(), "relative min-h-11 shrink-0")}
      >
        {t("cta")}
        <ArrowUpRight aria-hidden="true" />
      </a>
    </aside>
  );
}
