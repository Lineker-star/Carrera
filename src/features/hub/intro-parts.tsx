"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useAction } from "@/features/network/use-action";
import { useRouter } from "@/i18n/navigation";
import { startDirectConversation } from "@/server/actions/messages";
import { respondIntro, sendIntro } from "@/server/actions/hub";

export function IntroForm({
  kind,
  toUserId,
  startups,
}: {
  kind: "cofounder" | "investor";
  toUserId: string;
  startups: { id: string; name: string }[];
}) {
  const t = useTranslations("hub.intros");
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [startupId, setStartupId] = useState(startups[0]?.id ?? "");
  const { pending, run } = useAction();
  if (kind === "investor" && startups.length === 0)
    return <p className="text-xs text-muted-foreground">{t("needStartup")}</p>;
  if (!open)
    return (
      <Button
        type="button"
        size="sm"
        className="min-h-11"
        onClick={() => setOpen(true)}
      >
        {t(kind === "investor" ? "requestInvestor" : "requestCofounder")}
      </Button>
    );
  return (
    <form
      className="space-y-3 rounded-lg border p-3"
      onSubmit={(ev) => {
        ev.preventDefault();
        run(
          () =>
            sendIntro({
              kind,
              toUserId,
              startupId: startupId || null,
              message,
            }),
          () => setOpen(false),
          t("sent"),
        );
      }}
    >
      {startups.length > 0 ? (
        <div className="space-y-1">
          <label htmlFor={`i-st-${toUserId}`} className="text-sm font-medium">
            {t("startup")}
          </label>
          <select
            id={`i-st-${toUserId}`}
            className="min-h-11 w-full rounded-lg border bg-background px-2 text-sm"
            value={startupId}
            onChange={(ev) => setStartupId(ev.target.value)}
          >
            {kind === "cofounder" ? (
              <option value="">{t("noStartup")}</option>
            ) : null}
            {startups.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>
      ) : null}
      <div className="space-y-1">
        <label htmlFor={`i-msg-${toUserId}`} className="text-sm font-medium">
          {t("message")}
        </label>
        <Textarea
          id={`i-msg-${toUserId}`}
          required
          minLength={10}
          maxLength={1500}
          value={message}
          onChange={(ev) => setMessage(ev.target.value)}
        />
      </div>
      <div className="flex gap-2">
        <Button type="submit" className="min-h-11" disabled={pending}>
          {t("send")}
        </Button>
        <Button
          type="button"
          variant="ghost"
          className="min-h-11"
          onClick={() => setOpen(false)}
        >
          {t("close")}
        </Button>
      </div>
    </form>
  );
}

export function IntroResponse({ id }: { id: string }) {
  const t = useTranslations("hub.intros");
  const { pending, run } = useAction();
  return (
    <div className="flex flex-wrap gap-2">
      <Button
        type="button"
        size="sm"
        className="min-h-11"
        disabled={pending}
        onClick={() => run(() => respondIntro({ id, accept: true }))}
      >
        {t("accept")}
      </Button>
      <Button
        type="button"
        size="sm"
        variant="outline"
        className="min-h-11"
        disabled={pending}
        onClick={() => run(() => respondIntro({ id, accept: false }))}
      >
        {t("decline")}
      </Button>
    </div>
  );
}

export function MessageIntroButton({ userId }: { userId: string }) {
  const t = useTranslations("hub.intros");
  const router = useRouter();
  const { pending, run } = useAction();
  return (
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
      {t("message")}
    </Button>
  );
}
