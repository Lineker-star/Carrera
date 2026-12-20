"use client";

import { Bell } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect } from "react";
import { toast } from "sonner";
import { Link, useRouter } from "@/i18n/navigation";
import {
  authorizeRealtime,
  createBrowserSupabase,
} from "@/server/supabase/browser";

/** Bell with the unread count; a Realtime subscription refreshes it when a notification arrives. */
export function NotificationBell({
  unread,
  userId,
  locale,
}: {
  unread: number;
  userId: string;
  locale: "fr" | "en";
}) {
  const t = useTranslations("shell");
  const router = useRouter();
  useEffect(() => {
    const supabase = createBrowserSupabase();
    let cancelled = false;
    let channel: ReturnType<typeof supabase.channel> | undefined;
    void authorizeRealtime(supabase).then(() => {
      if (cancelled) return;
      channel = supabase
        .channel(`notifications:${userId}`)
        .on(
          "postgres_changes",
          {
            event: "INSERT",
            schema: "public",
            table: "notifications",
            filter: `user_id=eq.${userId}`,
          },
          (payload) => {
            const title = (payload.new as { title?: Record<string, string> })
              .title;
            if (title) toast(title[locale] ?? title.en ?? "");
            router.refresh();
          },
        )
        .subscribe();
    });
    return () => {
      cancelled = true;
      if (channel) void supabase.removeChannel(channel);
    };
  }, [userId, locale, router]);
  return (
    <Link
      href="/notifications"
      aria-label={
        unread > 0
          ? t("notificationsUnread", { count: unread })
          : t("notifications")
      }
      className="relative inline-flex size-11 items-center justify-center rounded-md hover:bg-muted"
    >
      <Bell className="size-5" aria-hidden="true" />
      {unread > 0 ? (
        <span
          aria-hidden="true"
          className="absolute end-1.5 top-1.5 grid min-w-4 place-items-center rounded-full bg-brand px-1 text-[10px] font-bold text-brand-foreground"
        >
          {unread > 9 ? "9+" : unread}
        </span>
      ) : null}
    </Link>
  );
}
