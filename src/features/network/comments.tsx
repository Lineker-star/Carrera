"use client";

import { Reply, Trash2 } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { addComment, deleteComment } from "@/server/actions/network";
import type { PostComment } from "@/server/queries/network";
import { MentionText } from "./mention-text";
import { MentionTextarea } from "./mention-textarea";
import { PersonName } from "./post-parts";
import { ReportButton } from "./report-button";
import { useAction } from "./use-action";

/** Comments of a post, one level of replies deep, and the form for a new comment. */
export function Comments({
  postId,
  comments,
  handles,
  userId,
}: {
  postId: string;
  comments: PostComment[];
  handles: string[];
  userId: string;
}) {
  const t = useTranslations("network.feed");
  const [replyTo, setReplyTo] = useState<string | null>(null);
  const roots = comments.filter((c) => !c.parent_id);
  const item = (c: PostComment) => (
    <CommentItem
      comment={c}
      postId={postId}
      handles={handles}
      userId={userId}
      replying={replyTo === c.id}
      onReply={(on) => setReplyTo(on ? c.id : null)}
    />
  );
  return (
    <>
      {roots.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("noComments")}</p>
      ) : (
        <ul className="space-y-3">
          {roots.map((c) => {
            const replies = comments.filter((r) => r.parent_id === c.id);
            return (
              <li key={c.id} className="space-y-2">
                {item(c)}
                {replies.length > 0 ? (
                  <ul
                    aria-label={t("repliesLabel")}
                    className="ms-3 space-y-2 border-s-2 ps-3 sm:ms-6"
                  >
                    {replies.map((r) => (
                      <li key={r.id}>{item(r)}</li>
                    ))}
                  </ul>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
      <CommentForm postId={postId} />
    </>
  );
}

function CommentItem({
  comment: c,
  postId,
  handles,
  userId,
  replying,
  onReply,
}: {
  comment: PostComment;
  postId: string;
  handles: string[];
  userId: string;
  replying: boolean;
  onReply: (on: boolean) => void;
}) {
  const t = useTranslations("network.feed");
  const format = useFormatter();
  const { pending, run } = useAction();
  if (c.removed || !c.author)
    return (
      <p className="rounded-lg border border-dashed p-3 text-sm text-muted-foreground">
        {t("commentRemoved")}
      </p>
    );
  return (
    <div
      id={`c-${c.id}`}
      className="scroll-mt-24 rounded-lg border bg-card p-3 text-sm target:border-brand"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-2">
        <PersonName person={c.author} />
        <time dateTime={c.created_at} className="text-xs text-muted-foreground">
          {format.dateTime(new Date(c.created_at), {
            dateStyle: "medium",
            timeStyle: "short",
            timeZone: "Africa/Douala",
          })}
        </time>
      </div>
      <p className="mt-1 break-words whitespace-pre-wrap">
        <MentionText text={c.body ?? ""} handles={handles} />
      </p>
      <div className="flex flex-wrap items-center">
        <Button
          type="button"
          size="sm"
          variant="ghost"
          className="min-h-11"
          aria-expanded={replying}
          onClick={() => onReply(!replying)}
        >
          <Reply aria-hidden="true" className="rtl:-scale-x-100" />
          {t("reply")}
        </Button>
        {c.author_id === userId ? (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="min-h-11"
            disabled={pending}
            onClick={() =>
              run(() => deleteComment({ commentId: c.id, postId }))
            }
          >
            <Trash2 aria-hidden="true" />
            {t("delete")}
          </Button>
        ) : (
          <ReportButton type="comment" id={c.id} />
        )}
      </div>
      {replying ? (
        <CommentForm
          postId={postId}
          parent={{
            id: c.id,
            name: c.author.name ?? "",
            // answering yourself needs no mention
            prefix:
              c.author.handle && c.author_id !== userId
                ? `@${c.author.handle} `
                : "",
          }}
          onClose={() => onReply(false)}
        />
      ) : null}
    </div>
  );
}

function CommentForm({
  postId,
  parent,
  onClose,
}: {
  postId: string;
  parent?: { id: string; name: string; prefix: string };
  onClose?: () => void;
}) {
  const t = useTranslations("network.feed");
  const id = useId();
  const form = useRef<HTMLFormElement>(null);
  const [body, setBody] = useState(parent?.prefix ?? "");
  const { pending, run } = useAction();
  const isReply = !!parent;
  useEffect(() => {
    if (!isReply) return;
    const el = form.current?.querySelector("textarea");
    el?.focus();
    el?.setSelectionRange(el.value.length, el.value.length);
  }, [isReply]);
  return (
    <form
      ref={form}
      className="flex flex-col gap-2"
      onSubmit={(ev) => {
        ev.preventDefault();
        run(
          () => addComment({ postId, body, parentId: parent?.id ?? null }),
          () => {
            setBody("");
            onClose?.();
          },
        );
      }}
    >
      <label htmlFor={id} className="text-sm font-semibold">
        {parent
          ? parent.name
            ? t("replyLabel", { name: parent.name })
            : t("reply")
          : t("commentLabel")}
      </label>
      <MentionTextarea
        id={id}
        value={body}
        maxLength={1500}
        placeholder={t("mentionHint")}
        onValueChange={setBody}
      />
      <div className="flex justify-end gap-2">
        {onClose ? (
          <Button
            type="button"
            variant="ghost"
            className="min-h-11"
            disabled={pending}
            onClick={onClose}
          >
            {t("cancelEdit")}
          </Button>
        ) : null}
        <Button
          type="submit"
          className="min-h-11"
          disabled={
            pending ||
            body.trim().length === 0 ||
            body.trim() === parent?.prefix.trim()
          }
        >
          {parent ? t("reply") : t("commentSend")}
        </Button>
      </div>
    </form>
  );
}
