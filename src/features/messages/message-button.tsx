"use client";

import { Loader2, MessageCircle } from "lucide-react";
import { useTranslations } from "next-intl";
import { useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useRouter } from "@/i18n/navigation";
import { startApplicationThread } from "@/server/actions/messages";

/** Opens (creating if needed) the message thread for an application. */
export function MessageApplicationButton({
  applicationId,
}: {
  applicationId: string;
}) {
  const t = useTranslations("messages");
  const e = useTranslations("errors");
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <Button
      type="button"
      variant="outline"
      className="min-h-11"
      disabled={pending}
      onClick={() =>
        start(async () => {
          const res = await startApplicationThread(applicationId);
          if (!res.ok)
            return void toast.error(
              e.has(res.error.code as never)
                ? e(res.error.code as never)
                : e("unknown"),
            );
          router.push(`/messages/${res.data.id}`);
        })
      }
    >
      {pending ? (
        <Loader2 className="animate-spin" aria-hidden="true" />
      ) : (
        <MessageCircle aria-hidden="true" />
      )}
      {t("messageButton")}
    </Button>
  );
}
