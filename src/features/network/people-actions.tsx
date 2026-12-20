"use client";

import { Check, MessageCircle, UserMinus, UserPlus, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { useRouter } from "@/i18n/navigation";
import { startDirectConversation } from "@/server/actions/messages";
import {
  removeConnection,
  requestConnection,
  respondConnection,
  setFollow,
} from "@/server/actions/network";
import { useAction } from "./use-action";

export type Relation = "none" | "connected" | "sent" | "received";

export function PersonActions({
  userId,
  relation,
  following,
}: {
  userId: string;
  relation: Relation;
  following?: boolean;
}) {
  const t = useTranslations("network.people");
  const router = useRouter();
  const { pending, run } = useAction();
  return (
    <div className="flex flex-wrap gap-2">
      {relation === "none" ? (
        <Button
          type="button"
          size="sm"
          className="min-h-11"
          disabled={pending}
          onClick={() =>
            run(() => requestConnection(userId), undefined, t("requestSent"))
          }
        >
          <UserPlus aria-hidden="true" />
          {t("connect")}
        </Button>
      ) : null}
      {relation === "sent" ? (
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="min-h-11"
          disabled={pending}
          onClick={() => run(() => removeConnection(userId))}
        >
          <X aria-hidden="true" />
          {t("withdraw")}
        </Button>
      ) : null}
      {relation === "received" ? (
        <>
          <Button
            type="button"
            size="sm"
            className="min-h-11"
            disabled={pending}
            onClick={() =>
              run(() => respondConnection({ userId, accept: true }))
            }
          >
            <Check aria-hidden="true" />
            {t("accept")}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="min-h-11"
            disabled={pending}
            onClick={() =>
              run(() => respondConnection({ userId, accept: false }))
            }
          >
            <X aria-hidden="true" />
            {t("decline")}
          </Button>
        </>
      ) : null}
      {relation === "connected" ? (
        <>
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="min-h-11"
            disabled={pending}
            onClick={() =>
              run(
                () => startDirectConversation(userId),
                (d) => router.push(`/messages/${d.id}`),
              )
            }
          >
            <MessageCircle aria-hidden="true" />
            {t("message")}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="min-h-11"
            disabled={pending}
            onClick={() => run(() => removeConnection(userId))}
          >
            <UserMinus aria-hidden="true" />
            {t("remove")}
          </Button>
        </>
      ) : null}
      {following !== undefined ? (
        <Button
          type="button"
          size="sm"
          variant="ghost"
          className="min-h-11"
          aria-pressed={following}
          disabled={pending}
          onClick={() => run(() => setFollow({ userId, follow: !following }))}
        >
          {following ? t("unfollow") : t("follow")}
        </Button>
      ) : null}
    </div>
  );
}
