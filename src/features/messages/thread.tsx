"use client";

import { Flag, Loader2, Paperclip, SendHorizontal, X } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useEffect, useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useRouter } from "@/i18n/navigation";
import { MESSAGE_FILES_BUCKET } from "@/lib/message-files";
import {
  blockUser,
  markConversationRead,
  reportMessage,
  sendMessage,
  unblockUser,
} from "@/server/actions/messages";
import {
  authorizeRealtime,
  createBrowserSupabase,
} from "@/server/supabase/browser";

import type { ChatMessage } from "@/server/queries/messages";
import { MessageFile, formatSize } from "./message-file";
import { prepareMessageFile, type ReadyFile } from "./prepare-file";

type Msg = ChatMessage;

const REASONS = [
  "scam",
  "payment_request",
  "discrimination",
  "spam",
  "inappropriate",
  "other",
] as const;

function useErr() {
  const e = useTranslations("errors");
  return (code: string) =>
    e.has(code as never) ? e(code as never) : e("unknown");
}

export function Thread({
  conversationId,
  userId,
  initial,
  othersReadAt,
  otherId,
  blockedByMe,
  blockedMe,
}: {
  conversationId: string;
  userId: string;
  initial: Msg[];
  othersReadAt: string | null;
  otherId: string | null;
  blockedByMe: boolean;
  blockedMe: boolean;
}) {
  const t = useTranslations("messages");
  const err = useErr();
  const format = useFormatter();
  const router = useRouter();
  const [messages, setMessages] = useState<Msg[]>(initial);
  const [readAt, setReadAt] = useState<string | null>(othersReadAt);
  const [body, setBody] = useState("");
  const [file, setFile] = useState<ReadyFile | null>(null);
  const [preparing, setPreparing] = useState(false);
  const picker = useRef<HTMLInputElement>(null);
  const [pending, start] = useTransition();
  const [reporting, setReporting] = useState<string | null>(null);
  const bottom = useRef<HTMLDivElement>(null);

  // keep the list in sync with the server render (after router.refresh)
  const [seenInitial, setSeenInitial] = useState(initial);
  if (seenInitial !== initial) {
    setSeenInitial(initial);
    setMessages((prev) => {
      const ids = new Set(initial.map((m) => m.id));
      return [...initial, ...prev.filter((m) => !ids.has(m.id))].sort((x, y) =>
        x.created_at < y.created_at ? -1 : 1,
      );
    });
    setReadAt(othersReadAt);
  }

  // mark as read on open and when a new message from the other side arrives
  useEffect(() => {
    void markConversationRead(conversationId).then(() => router.refresh());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversationId]);

  useEffect(() => {
    const supabase = createBrowserSupabase();
    let cancelled = false;
    let channel: ReturnType<typeof supabase.channel> | undefined;
    void authorizeRealtime(supabase).then(() => {
      if (cancelled) return;
      channel = supabase
        .channel(`thread:${conversationId}`)
        .on(
          "postgres_changes",
          {
            event: "INSERT",
            schema: "public",
            table: "messages",
            filter: `conversation_id=eq.${conversationId}`,
          },
          (payload) => {
            const m = payload.new as Msg;
            setMessages((prev) =>
              prev.some((p) => p.id === m.id) ? prev : [...prev, m],
            );
            if (m.sender_id !== userId) {
              void markConversationRead(conversationId);
              setReadAt(null);
            }
          },
        )
        .on(
          "postgres_changes",
          {
            event: "UPDATE",
            schema: "public",
            table: "conversation_members",
            filter: `conversation_id=eq.${conversationId}`,
          },
          (payload) => {
            const row = payload.new as {
              user_id: string;
              last_read_at: string;
            };
            if (row.user_id !== userId) setReadAt(row.last_read_at);
          },
        )
        .subscribe();
    });
    return () => {
      cancelled = true;
      if (channel) void supabase.removeChannel(channel);
    };
  }, [conversationId, userId]);

  // Realtime can drop on flaky mobile networks: refresh from the server as a safety net
  useEffect(() => {
    const id = setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, 20_000);
    return () => clearInterval(id);
  }, [router]);

  useEffect(() => {
    bottom.current?.scrollIntoView({ block: "end" });
  }, [messages.length]);

  const lastMine = [...messages].reverse().find((m) => m.sender_id === userId);
  const seen =
    lastMine && readAt && new Date(readAt) >= new Date(lastMine.created_at);
  const blocked = blockedByMe || blockedMe;

  async function pick(chosen: File | undefined) {
    if (picker.current) picker.current.value = "";
    if (!chosen) return;
    setPreparing(true);
    const res = await prepareMessageFile(chosen);
    setPreparing(false);
    if (!res.ok) return void toast.error(err(res.error.code));
    setFile(res.data);
  }

  function submit() {
    const text = body.trim();
    if ((!text && !file) || pending || preparing) return;
    start(async () => {
      let sent: { path: string; name: string } | undefined;
      if (file) {
        const path = `${conversationId}/${userId}/${crypto.randomUUID()}.${file.ext}`;
        const up = await createBrowserSupabase()
          .storage.from(MESSAGE_FILES_BUCKET)
          .upload(path, file.blob, { contentType: file.mime });
        if (up.error) return void toast.error(err("upload_failed"));
        sent = { path, name: file.name };
      }
      const res = await sendMessage({ conversationId, body: text, file: sent });
      if (!res.ok) return void toast.error(err(res.error.code));
      setBody("");
      setFile(null);
      setMessages((prev) =>
        prev.some((p) => p.id === res.data.id)
          ? prev
          : [
              ...prev,
              {
                id: res.data.id,
                sender_id: userId,
                body: text,
                created_at: new Date().toISOString(),
                file_name: file?.name,
                file_mime: file?.mime,
                file_size: file?.blob.size,
              },
            ],
      );
    });
  }

  return (
    <div className="flex flex-col gap-4">
      <ol
        aria-label={t("log")}
        aria-live="polite"
        className="flex min-h-64 flex-col gap-2 rounded-xl border bg-card p-3"
      >
        {messages.length === 0 ? (
          <li className="m-auto text-sm text-muted-foreground">
            {t("threadEmpty")}
          </li>
        ) : null}
        {messages.map((m) => {
          const mine = m.sender_id === userId;
          return (
            <li
              key={m.id}
              className={
                mine ? "flex flex-col items-end" : "flex flex-col items-start"
              }
            >
              <div
                className={
                  mine
                    ? "max-w-[85%] rounded-2xl rounded-ee-sm bg-brand px-3 py-2 text-sm break-words whitespace-pre-wrap text-brand-foreground"
                    : "max-w-[85%] rounded-2xl rounded-es-sm bg-muted px-3 py-2 text-sm break-words whitespace-pre-wrap"
                }
              >
                {m.file_name ? <MessageFile message={m} /> : null}
                {m.body ? <span>{m.body}</span> : null}
              </div>
              <div className="mt-0.5 flex items-center gap-2 text-xs text-muted-foreground">
                <time dateTime={m.created_at}>
                  {format.dateTime(new Date(m.created_at), {
                    dateStyle: "short",
                    timeStyle: "short",
                  })}
                </time>
                {mine && m.id === lastMine?.id && seen ? (
                  <span>{t("seen")}</span>
                ) : null}
                {!mine ? (
                  <button
                    type="button"
                    onClick={() => setReporting(m.id)}
                    className="inline-flex min-h-8 items-center gap-1 rounded px-1 hover:text-foreground"
                  >
                    <Flag className="size-3" aria-hidden="true" />
                    {t("report")}
                  </button>
                ) : null}
              </div>
              {reporting === m.id ? (
                <ReportForm
                  message={m}
                  onDone={() => {
                    setReporting(null);
                    router.refresh();
                  }}
                />
              ) : null}
            </li>
          );
        })}
      </ol>
      <div ref={bottom} className="-mt-4" />

      {blocked ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-muted/50 p-3 text-sm">
          <span>{blockedByMe ? t("youBlocked") : t("blockedYou")}</span>
          {blockedByMe && otherId ? (
            <Button
              variant="outline"
              className="min-h-11"
              onClick={() =>
                start(async () => {
                  const res = await unblockUser(otherId);
                  if (!res.ok) return void toast.error(err(res.error.code));
                  router.refresh();
                })
              }
            >
              {t("unblock")}
            </Button>
          ) : null}
        </div>
      ) : (
        <form
          className="space-y-2"
          onSubmit={(ev) => {
            ev.preventDefault();
            submit();
          }}
        >
          <Label htmlFor="msg-body">{t("composerLabel")}</Label>
          <Textarea
            id="msg-body"
            value={body}
            maxLength={4000}
            rows={3}
            onChange={(e) => setBody(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
                e.preventDefault();
                submit();
              }
            }}
            className="min-h-20"
          />
          {file ? (
            <div className="flex items-center gap-2 rounded-lg border bg-muted/50 ps-3 text-sm">
              <Paperclip className="size-4 shrink-0" aria-hidden="true" />
              <span className="min-w-0 flex-1 truncate">{file.name}</span>
              <span className="shrink-0 text-xs text-muted-foreground">
                {formatSize(format, file.blob.size)}
              </span>
              <Button
                type="button"
                size="icon"
                variant="ghost"
                className="size-11 shrink-0"
                disabled={pending}
                aria-label={t("removeFile")}
                onClick={() => setFile(null)}
              >
                <X aria-hidden="true" />
              </Button>
            </div>
          ) : null}
          <input
            ref={picker}
            type="file"
            hidden
            accept=".pdf,.docx,image/jpeg,image/png,image/webp"
            onChange={(ev) => void pick(ev.target.files?.[0])}
          />
          <p className="text-xs text-muted-foreground">
            {t("hint")} {t("fileHint")}.
          </p>
          <div className="flex items-center justify-between gap-2">
            <Button
              type="button"
              variant="ghost"
              className="min-h-11"
              disabled={pending || preparing}
              onClick={() => picker.current?.click()}
            >
              {preparing ? (
                <Loader2 className="animate-spin" aria-hidden="true" />
              ) : (
                <Paperclip aria-hidden="true" />
              )}
              {t("attach")}
            </Button>
            <Button
              type="submit"
              disabled={
                pending || preparing || (body.trim().length === 0 && !file)
              }
              className="min-h-11"
            >
              {pending ? (
                <Loader2 className="animate-spin" aria-hidden="true" />
              ) : (
                <SendHorizontal
                  aria-hidden="true"
                  className="rtl:-scale-x-100"
                />
              )}
              {t("send")}
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}

function ReportForm({ message, onDone }: { message: Msg; onDone: () => void }) {
  const t = useTranslations("messages");
  const tr = useTranslations("messages.reasons");
  const err = useErr();
  const [reason, setReason] = useState<(typeof REASONS)[number]>("spam");
  const [alsoBlock, setAlsoBlock] = useState(false);
  const [pending, start] = useTransition();
  return (
    <form
      className="mt-2 w-full max-w-sm space-y-3 rounded-xl border bg-background p-3"
      onSubmit={(ev) => {
        ev.preventDefault();
        start(async () => {
          const res = await reportMessage({ messageId: message.id, reason });
          if (!res.ok) return void toast.error(err(res.error.code));
          if (alsoBlock) {
            const b = await blockUser(message.sender_id);
            if (!b.ok) return void toast.error(err(b.error.code));
          }
          toast.success(t("reported"));
          onDone();
        });
      }}
    >
      <div className="space-y-1">
        <Label htmlFor={`rr-${message.id}`}>{t("reportReason")}</Label>
        <select
          id={`rr-${message.id}`}
          value={reason}
          onChange={(e) => setReason(e.target.value as typeof reason)}
          className="min-h-11 w-full rounded-lg border bg-background px-3 text-sm"
        >
          {REASONS.map((r) => (
            <option key={r} value={r}>
              {tr(r)}
            </option>
          ))}
        </select>
      </div>
      <label className="flex min-h-11 items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={alsoBlock}
          onChange={(e) => setAlsoBlock(e.target.checked)}
          className="size-4"
        />
        {t("alsoBlock")}
      </label>
      <div className="flex gap-2">
        <Button type="submit" disabled={pending} className="min-h-11">
          {t("sendReport")}
        </Button>
        <Button
          type="button"
          variant="ghost"
          onClick={onDone}
          className="min-h-11"
        >
          {t("cancel")}
        </Button>
      </div>
    </form>
  );
}
