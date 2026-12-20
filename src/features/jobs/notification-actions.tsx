"use client";

import { useTranslations } from "next-intl";
import { useTransition } from "react";
import { Button } from "@/components/ui/button";
import { useRouter } from "@/i18n/navigation";
import { markNotificationsRead } from "@/server/actions/applications";

export function MarkAllRead({ disabled }: { disabled: boolean }) {
  const t = useTranslations("notifications");
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <Button
      type="button"
      variant="outline"
      className="min-h-11"
      disabled={disabled || pending}
      onClick={() =>
        start(async () => {
          await markNotificationsRead();
          router.refresh();
        })
      }
    >
      {t("markAll")}
    </Button>
  );
}

export function OpenNotification({
  id,
  href,
  children,
}: {
  id: string;
  href: string | null;
  children: React.ReactNode;
}) {
  const router = useRouter();
  return (
    <button
      type="button"
      className="block w-full text-start"
      onClick={async () => {
        await markNotificationsRead([id]);
        if (href) router.push(href);
        else router.refresh();
      }}
    >
      {children}
    </button>
  );
}
