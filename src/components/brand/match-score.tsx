import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";

/** Job ↔ passport match, 0–100, with a text tier (never colour alone). */
export function MatchScore({
  score,
  className,
}: {
  score: number;
  className?: string;
}) {
  const t = useTranslations("brand.match");
  const value = Math.min(100, Math.max(0, Math.round(score)));
  const tier = value >= 75 ? "high" : value >= 50 ? "medium" : "low";
  const bar = {
    high: "bg-success",
    medium: "bg-warning",
    low: "bg-muted-foreground",
  }[tier];
  return (
    <div
      className={cn("w-full max-w-48", className)}
      role="img"
      aria-label={t("aria", { score: value, tier: t(tier) })}
    >
      <div className="mb-1 flex items-baseline justify-between text-sm">
        <span className="font-semibold tabular-nums">{value}%</span>
        <span className="text-muted-foreground">{t(tier)}</span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-muted">
        <div
          className={cn("h-full rounded-full", bar)}
          style={{ width: `${value}%` }}
        />
      </div>
    </div>
  );
}
