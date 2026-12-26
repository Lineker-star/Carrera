"use client";

import {
  HandHeart,
  Heart,
  Lightbulb,
  MessageSquare,
  PartyPopper,
  Trash2,
} from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Link } from "@/i18n/navigation";
import {
  addComment,
  createPost,
  deleteComment,
  deletePost,
  reactToPost,
} from "@/server/actions/network";
import type { FeedPost, Person } from "@/server/queries/network";
import { REACTIONS } from "./reactions";
import { ReportButton } from "./report-button";
import { useAction } from "./use-action";

export function PersonName({ person }: { person: Person }) {
  const t = useTranslations("network");
  const name = person.name ?? t("unknownMember");
  return person.handle ? (
    <Link
      href={`/u/${person.handle}`}
      className="font-semibold hover:underline"
    >
      {name}
    </Link>
  ) : (
    <span className="font-semibold">{name}</span>
  );
}

export function PostComposer({
  groupId,
  groups,
  onDone,
}: {
  groupId?: string;
  groups?: { id: string; name: string }[];
  onDone?: () => void;
}) {
  const t = useTranslations("network.feed");
  const [body, setBody] = useState("");
  const [group, setGroup] = useState(groupId ?? "");
  const { pending, run } = useAction();
  return (
    <form
      className="space-y-3 rounded-xl border bg-card p-4"
      onSubmit={(ev) => {
        ev.preventDefault();
        run(
          () => createPost({ body, groupId: group || null }),
          () => {
            setBody("");
            onDone?.();
          },
          t("posted"),
        );
      }}
    >
      <label htmlFor="post-body" className="text-sm font-semibold">
        {t("composerLabel")}
      </label>
      <Textarea
        id="post-body"
        value={body}
        maxLength={3000}
        placeholder={t("composerPlaceholder")}
        onChange={(ev) => setBody(ev.target.value)}
      />
      <div className="flex flex-wrap items-center justify-between gap-2">
        {!groupId && groups && groups.length > 0 ? (
          <>
            <label htmlFor="post-group" className="sr-only">
              {t("postTo")}
            </label>
            <select
              id="post-group"
              className="min-h-11 rounded-lg border bg-background px-2 text-sm"
              value={group}
              onChange={(ev) => setGroup(ev.target.value)}
            >
              <option value="">{t("everyone")}</option>
              {groups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>
          </>
        ) : (
          <span />
        )}
        <Button
          type="submit"
          className="min-h-11"
          disabled={pending || body.trim().length === 0}
        >
          {t("post")}
        </Button>
      </div>
    </form>
  );
}

const ICONS = {
  like: Heart,
  celebrate: PartyPopper,
  insightful: Lightbulb,
  support: HandHeart,
} as const;

export function PostCard({
  post,
  mine,
  detail,
}: {
  post: Omit<FeedPost, "comments"> & { comments?: number };
  mine: boolean;
  detail?: boolean;
}) {
  const t = useTranslations("network.feed");
  const format = useFormatter();
  const { pending, run } = useAction();
  return (
    <article className="space-y-3 rounded-xl border bg-card p-4">
      <header className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
        <div className="min-w-0">
          <PersonName person={post.author} />
          {post.author.headline ? (
            <span className="block truncate text-xs text-muted-foreground">
              {post.author.headline}
            </span>
          ) : null}
        </div>
        <time
          dateTime={post.created_at}
          className="text-xs text-muted-foreground"
        >
          {format.dateTime(new Date(post.created_at), {
            dateStyle: "medium",
            timeStyle: "short",
            timeZone: "Africa/Douala",
          })}
        </time>
      </header>
      {post.group_name && post.group_slug ? (
        <Link
          href={`/network/groups/${post.group_slug}`}
          className="text-xs font-medium text-brand-text hover:underline"
        >
          {post.group_name}
        </Link>
      ) : null}
      <p className="text-sm break-words whitespace-pre-wrap">{post.body}</p>
      <footer className="flex flex-wrap items-center gap-1">
        <div
          role="group"
          aria-label={t("reactions.label")}
          className="flex flex-wrap items-center"
        >
          {REACTIONS.map((r) => {
            const Icon = ICONS[r];
            const n =
              post.reactions?.[r] ??
              (r === "like" && !post.reactions ? post.likes : 0);
            const on =
              post.mine === r ||
              (!post.reactions && r === "like" && post.liked);
            return (
              <Button
                key={r}
                type="button"
                size="sm"
                variant="ghost"
                className="min-h-11 px-2"
                aria-pressed={on}
                disabled={pending}
                aria-label={t("reactions." + r)}
                title={t("reactions." + r)}
                onClick={() => {
                  navigator.vibrate?.(8);
                  run(() => reactToPost({ postId: post.id, reaction: r }));
                }}
              >
                <Icon
                  key={String(on)}
                  aria-hidden="true"
                  className={on ? "like-pop fill-current text-brand-text" : ""}
                />
                {n > 0 ? <span className="text-xs">{n}</span> : null}
              </Button>
            );
          })}
        </div>
        {!detail ? (
          <Link
            href={`/network/posts/${post.id}`}
            className="inline-flex min-h-11 items-center gap-1 rounded-lg px-2.5 text-sm font-medium hover:bg-muted"
          >
            <MessageSquare className="size-4" aria-hidden="true" />
            {t("comments", { count: post.comments ?? 0 })}
          </Link>
        ) : null}
        {mine ? (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="min-h-11"
            disabled={pending}
            onClick={() => run(() => deletePost(post.id))}
          >
            <Trash2 aria-hidden="true" />
            {t("delete")}
          </Button>
        ) : (
          <ReportButton type="post" id={post.id} />
        )}
      </footer>
    </article>
  );
}

export function CommentForm({ postId }: { postId: string }) {
  const t = useTranslations("network.feed");
  const [body, setBody] = useState("");
  const { pending, run } = useAction();
  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={(ev) => {
        ev.preventDefault();
        run(
          () => addComment({ postId, body }),
          () => setBody(""),
        );
      }}
    >
      <label htmlFor="comment-body" className="text-sm font-semibold">
        {t("commentLabel")}
      </label>
      <Textarea
        id="comment-body"
        value={body}
        maxLength={1500}
        onChange={(ev) => setBody(ev.target.value)}
      />
      <Button
        type="submit"
        className="min-h-11 self-end"
        disabled={pending || body.trim().length === 0}
      >
        {t("commentSend")}
      </Button>
    </form>
  );
}

export function CommentActions({
  postId,
  commentId,
  mine,
}: {
  postId: string;
  commentId: string;
  mine: boolean;
}) {
  const t = useTranslations("network.feed");
  const { pending, run } = useAction();
  return mine ? (
    <Button
      type="button"
      size="sm"
      variant="ghost"
      className="min-h-11"
      disabled={pending}
      onClick={() => run(() => deleteComment({ commentId, postId }))}
    >
      <Trash2 aria-hidden="true" />
      {t("delete")}
    </Button>
  ) : (
    <ReportButton type="comment" id={commentId} />
  );
}
