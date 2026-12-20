"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useAction } from "@/features/network/use-action";
import { resolveGigDispute } from "@/server/actions/gigs";

export function DisputeActions({ milestoneId }: { milestoneId: string }) {
  const t = useTranslations("gigs.disputes");
  const [note, setNote] = useState("");
  const { pending, run } = useAction();
  const go = (action: "release" | "refund") =>
    run(
      () => resolveGigDispute({ milestoneId, action, note }),
      undefined,
      t("resolved"),
    );
  return (
    <div className="space-y-2">
      <label htmlFor={`n-${milestoneId}`} className="text-sm font-medium">
        {t("note")}
      </label>
      <Textarea
        id={`n-${milestoneId}`}
        required
        maxLength={1000}
        value={note}
        onChange={(ev) => setNote(ev.target.value)}
      />
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          className="min-h-11"
          disabled={pending || !note.trim()}
          onClick={() => go("release")}
        >
          {t("release")}
        </Button>
        <Button
          type="button"
          variant="outline"
          className="min-h-11"
          disabled={pending || !note.trim()}
          onClick={() => go("refund")}
        >
          {t("refund")}
        </Button>
      </div>
    </div>
  );
}
