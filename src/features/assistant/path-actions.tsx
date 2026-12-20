"use client";

import { Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { pathCoaching } from "@/server/actions/ai";

export function PathCoaching({
  jobId,
  role,
  disabled,
}: {
  jobId?: string;
  role?: string;
  disabled: boolean;
}) {
  const t = useTranslations("assistant.path");
  const e = useTranslations("errors");
  const [pending, start] = useTransition();
  const [text, setText] = useState<string | null>(null);
  return (
    <div className="space-y-3">
      <Button
        type="button"
        variant="outline"
        className="min-h-11"
        disabled={disabled || pending}
        onClick={() =>
          start(async () => {
            const res = await pathCoaching({ jobId, role });
            if (!res.ok)
              return void toast.error(
                e.has(res.error.code as never)
                  ? e(res.error.code as never)
                  : e("unknown"),
              );
            setText(res.data.text);
          })
        }
      >
        {pending ? (
          <Loader2 className="animate-spin" aria-hidden="true" />
        ) : null}
        {t("coaching")}
      </Button>
      {text ? (
        <p
          role="status"
          className="rounded-xl border bg-card p-4 text-sm whitespace-pre-line"
        >
          {text}
        </p>
      ) : null}
    </div>
  );
}
