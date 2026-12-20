"use client";

import { MessageCircle } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect } from "react";
import { Link, useRouter } from "@/i18n/navigation";
import {
  authorizeRealtime,
  createBrowserSupabase,
} from "@/server/supabase/browser";

/** Header link to the inbox with the unread count; refreshes when a message arrives for the user. */
export function MessagesLink({
  unread,
  userId,
}: {
  unread: number;
  userId: string;
}) {
  const t = useTranslations("shell");
  const router = useRouter();
  useEffect(() => {
    const supabase = createBrowserSupabase();
    let cancelled = false;
    let channel: ReturnType<typeof supabase.channel> | undefined;
    void authorizeRealtime(supabase).then(() => {
      if (cancelled) return;
      // RLS limits the stream to conversations the user can read
      channel = supabase
        .channel(`inbox:${userId}`)
        .on(
          "postgres_changes",
          { event: "INSERT", schema: "public", table: "messages" },
          (payload) => {
            if ((payload.new as { sender_id?: string }).sender_id !== userId)
              router.refresh();
          },
        )
        .subscribe();
    });
    return () => {
      cancelled = true;
      if (channel) void supabase.removeChannel(channel);
    };
  }, [userId, router]);
  return (
    <Link
      href="/messages"
      aria-label={
        unread > 0 ? t("messagesUnread", { count: unread }) : t("messages")
      }
      className="relative inline-flex size-11 items-center justify-center rounded-md hover:bg-muted"
    >
      <MessageCircle className="size-5" aria-hidden="true" />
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
