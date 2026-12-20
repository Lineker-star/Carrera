import {
  Award,
  BadgeCheck,
  GraduationCap,
  ThumbsUp,
  UserRound,
  type LucideIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";

/** Evidence sources of a skill (MASTER_SPEC §4B / enum skill_source). */
export type SkillSource =
  "self" | "course" | "assessment" | "endorsement" | "org_verified";

const config: Record<SkillSource, { icon: LucideIcon; className: string }> = {
  self: { icon: UserRound, className: "bg-muted text-muted-foreground" },
  endorsement: {
    icon: ThumbsUp,
    className: "bg-secondary text-secondary-foreground",
  },
  course: { icon: GraduationCap, className: "bg-brand/15 text-brand-text" },
  assessment: { icon: Award, className: "bg-brand/25 text-brand-text" },
  org_verified: {
    icon: BadgeCheck,
    className: "bg-highlight text-highlight-foreground",
  },
};

export function TrustBadge({
  source,
  className,
}: {
  source: SkillSource;
  className?: string;
}) {
  const t = useTranslations("brand.trust");
  const { icon: Icon, className: tone } = config[source];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium",
        tone,
        className,
      )}
    >
      <Icon className="size-3.5" aria-hidden="true" />
      {t(source)}
    </span>
  );
}
