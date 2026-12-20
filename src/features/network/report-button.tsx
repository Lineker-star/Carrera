"use client";

import { Flag } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { reportContent } from "@/server/actions/network";
import { useAction } from "./use-action";

const REASONS = [
  "spam",
  "scam",
  "discrimination",
  "inappropriate",
  "other",
] as const;

/** Inline report control for a post, comment, question or answer. */
export function ReportButton({
  type,
  id,
}: {
  type: "post" | "comment" | "question" | "answer" | "startup";
  id: string;
}) {
  const t = useTranslations("network.report");
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<(typeof REASONS)[number]>("spam");
  const { pending, run } = useAction();
  if (!open)
    return (
      <Button
        type="button"
        size="sm"
        variant="ghost"
        className="min-h-11"
        onClick={() => setOpen(true)}
      >
        <Flag aria-hidden="true" />
        {t("open")}
      </Button>
    );
  return (
    <form
      className="flex flex-wrap items-center gap-2"
      onSubmit={(ev) => {
        ev.preventDefault();
        run(
          () => reportContent({ type, id, reason }),
          () => setOpen(false),
          t("sent"),
        );
      }}
    >
      <label className="sr-only" htmlFor={`report-${id}`}>
        {t("reason")}
      </label>
      <select
        id={`report-${id}`}
        className="min-h-11 rounded-lg border bg-background px-2 text-sm"
        value={reason}
        onChange={(ev) =>
          setReason(ev.target.value as (typeof REASONS)[number])
        }
      >
        {REASONS.map((r) => (
          <option key={r} value={r}>
            {t(`reasons.${r}`)}
          </option>
        ))}
      </select>
      <Button type="submit" size="sm" className="min-h-11" disabled={pending}>
        {t("send")}
      </Button>
      <Button
        type="button"
        size="sm"
        variant="ghost"
        className="min-h-11"
        onClick={() => setOpen(false)}
      >
        {t("cancel")}
      </Button>
    </form>
  );
}
