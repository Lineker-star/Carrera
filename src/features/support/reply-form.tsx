"use client";

import { Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useRouter } from "@/i18n/navigation";
import { answerSupportRequest } from "@/server/actions/support";

export function SupportReplyForm({ id }: { id: string }) {
  const t = useTranslations("admin.support");
  const e = useTranslations("errors");
  const router = useRouter();
  const [reply, setReply] = useState("");
  const [pending, start] = useTransition();
  const run = (text: string) =>
    start(async () => {
      const r = await answerSupportRequest({ id, reply: text });
      if (!r.ok)
        return void toast.error(
          e.has(r.error.code as never)
            ? e(r.error.code as never)
            : e("unknown"),
        );
      if (!text) toast.success(t("closed"));
      else if (r.data.emailed) toast.success(t("answered"));
      else toast.warning(t("notEmailed"));
      router.refresh();
    });
  return (
    <form
      className="space-y-2"
      onSubmit={(ev) => {
        ev.preventDefault();
        run(reply.trim());
      }}
    >
      <Label htmlFor={`rep-${id}`}>{t("reply")}</Label>
      <Textarea
        id={`rep-${id}`}
        value={reply}
        onChange={(ev) => setReply(ev.target.value)}
        maxLength={5000}
        rows={4}
      />
      <div className="flex flex-wrap gap-2">
        <Button
          type="submit"
          className="min-h-11"
          disabled={pending || reply.trim().length < 2}
        >
          {pending ? (
            <Loader2 className="animate-spin" aria-hidden="true" />
          ) : null}
          {t("send")}
        </Button>
        <Button
          type="button"
          variant="outline"
          className="min-h-11"
          disabled={pending}
          onClick={() => {
            if (window.confirm(t("confirmClose"))) run("");
          }}
        >
          {t("close")}
        </Button>
      </div>
    </form>
  );
}
