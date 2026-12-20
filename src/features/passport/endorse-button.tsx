"use client";

import { ThumbsUp } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useRouter } from "@/i18n/navigation";
import { endorseSkill, retractEndorsement } from "@/server/actions/passport";

export function EndorseButton({
  userId,
  skillId,
  skillName,
  endorsed,
}: {
  userId: string;
  skillId: string;
  skillName: string;
  endorsed: boolean;
}) {
  const t = useTranslations("passport.endorse");
  const e = useTranslations("errors");
  const router = useRouter();
  const [pending, start] = useTransition();
  const [on, setOn] = useState(endorsed);
  return (
    <Button
      type="button"
      size="sm"
      variant={on ? "secondary" : "outline"}
      aria-pressed={on}
      disabled={pending}
      className="min-h-11"
      aria-label={t(on ? "undo" : "do", { skill: skillName })}
      onClick={() =>
        start(async () => {
          const res = on
            ? await retractEndorsement({ userId, skillId })
            : await endorseSkill({ userId, skillId });
          if (!res.ok) {
            toast.error(
              e.has(res.error.code) ? e(res.error.code) : e("unknown"),
            );
            return;
          }
          setOn(!on);
          router.refresh();
        })
      }
    >
      <ThumbsUp aria-hidden="true" />
      {t(on ? "endorsed" : "short")}
    </Button>
  );
}
