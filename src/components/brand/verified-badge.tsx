import { BadgeCheck } from "lucide-react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";

export function VerifiedBadge({
  className,
  iconOnly = false,
}: {
  className?: string;
  iconOnly?: boolean;
}) {
  const t = useTranslations("brand");
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 text-sm font-medium text-brand-text",
        className,
      )}
    >
      <BadgeCheck className="size-4" aria-hidden="true" />
      <span className={iconOnly ? "sr-only" : undefined}>{t("verified")}</span>
    </span>
  );
}
