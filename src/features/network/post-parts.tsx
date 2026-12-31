"use client";

import {
  HandHeart,
  Heart,
  Lightbulb,
  Loader2,
  MessageSquare,
  MoreHorizontal,
  PartyPopper,
  Pencil,
  Trash2,
} from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useId, useRef, useState } from "react";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Textarea } from "@/components/ui/textarea";
import { Link, useRouter } from "@/i18n/navigation";
import {
  addComment,
  createPost,
  deleteComment,
  deletePost,
  reactToPost,
  updatePost,
} from "@/server/actions/network";
import type { FeedPost, Person } from "@/server/queries/network";
import {
  PhotoPicker,
  toDraft,
  uploadDrafts,
  type DraftPhoto,
} from "./photo-picker";
import { PostPhotos } from "./post-photos";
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
  const [photos, setPhotos] = useState<DraftPhoto[]>([]);
  const id = useId();
  const { pending, run } = useAction();
  return (
    <form
      className="space-y-3 rounded-xl border bg-card p-4"
      onSubmit={(ev) => {
        ev.preventDefault();
        run(
          async () => {
            const stored = await uploadDrafts(photos, (key, path) =>
              setPhotos((prev) => markStored(prev, key, path)),
            );
            if (!stored.ok) return stored;
            return createPost({
              body,
              groupId: group || null,
              photos: stored.data,
            });
          },
          () => {
            setBody("");
            setPhotos([]);
            onDone?.();
          },
          t("posted"),
        );
      }}
    >
      <label htmlFor={`${id}-body`} className="text-sm font-semibold">
        {t("composerLabel")}
      </label>
      <Textarea
        id={`${id}-body`}
        value={body}
        maxLength={3000}
        placeholder={t("composerPlaceholder")}
        onChange={(ev) => setBody(ev.target.value)}
      />
      <PhotoPicker photos={photos} onChange={setPhotos} disabled={pending} />
      <div className="flex flex-wrap items-center justify-between gap-2">
        {!groupId && groups && groups.length > 0 ? (
          <>
            <label htmlFor={`${id}-group`} className="sr-only">
              {t("postTo")}
            </label>
            <select
              id={`${id}-group`}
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
          {pending ? (
            <Loader2 className="animate-spin" aria-hidden="true" />
          ) : null}
          {t("post")}
        </Button>
      </div>
    </form>
  );
}

const markStored = (list: DraftPhoto[], key: string, path: string) =>
  list.map((x) => (x.key === key ? { ...x, path } : x));

function PostEditor({
  post,
  onClose,
}: {
  post: { id: string; body: string; photos?: FeedPost["photos"] };
  onClose: () => void;
}) {
  const t = useTranslations("network.feed");
  const [body, setBody] = useState(post.body);
  const [photos, setPhotos] = useState<DraftPhoto[]>(() =>
    (post.photos ?? []).map(toDraft),
  );
  const id = useId();
  const { pending, run } = useAction();
  return (
    <form
      className="space-y-3"
      onSubmit={(ev) => {
        ev.preventDefault();
        run(
          async () => {
            const stored = await uploadDrafts(photos, (key, path) =>
              setPhotos((prev) => markStored(prev, key, path)),
            );
            if (!stored.ok) return stored;
            return updatePost({ postId: post.id, body, photos: stored.data });
          },
          onClose,
          t("saved"),
        );
      }}
    >
      <label htmlFor={id} className="text-sm font-semibold">
        {t("editLabel")}
      </label>
      <Textarea
        id={id}
        value={body}
        maxLength={3000}
        onChange={(ev) => setBody(ev.target.value)}
      />
      <PhotoPicker photos={photos} onChange={setPhotos} disabled={pending} />
      <div className="flex justify-end gap-2">
        <Button
          type="button"
          variant="ghost"
          className="min-h-11"
          disabled={pending}
          onClick={onClose}
        >
          {t("cancelEdit")}
        </Button>
        <Button
          type="submit"
          className="min-h-11"
          disabled={pending || body.trim().length === 0}
        >
          {pending ? (
            <Loader2 className="animate-spin" aria-hidden="true" />
          ) : null}
          {t("save")}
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
  const n = useTranslations("network");
  const router = useRouter();
  const format = useFormatter();
  const { pending, run } = useAction();
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  // the menu returns focus to its button when it closes, unless something else is opening
  const keepFocus = useRef(false);
  const card = useRef<HTMLElement>(null);
  return (
    <article ref={card} className="space-y-3 rounded-xl border bg-card p-4">
      <header className="flex items-start justify-between gap-2 text-sm">
        <div className="min-w-0">
          <PersonName person={post.author} />
          {post.author.headline ? (
            <span className="block truncate text-xs text-muted-foreground">
              {post.author.headline}
            </span>
          ) : null}
          <span className="text-xs text-muted-foreground">
            <time dateTime={post.created_at}>
              {format.dateTime(new Date(post.created_at), {
                dateStyle: "medium",
                timeStyle: "short",
                timeZone: "Africa/Douala",
              })}
            </time>
            {post.edited_at ? ` · ${t("edited")}` : null}
          </span>
        </div>
        {mine ? (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                type="button"
                size="icon"
                variant="ghost"
                className="-me-2 -mt-2 size-11 shrink-0"
                aria-label={t("menu")}
              >
                <MoreHorizontal aria-hidden="true" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="end"
              className="min-w-40"
              onCloseAutoFocus={(ev) => {
                if (keepFocus.current) ev.preventDefault();
                keepFocus.current = false;
                card.current?.querySelector("textarea")?.focus();
              }}
            >
              <DropdownMenuItem
                className="min-h-11"
                onSelect={() => {
                  keepFocus.current = true;
                  setEditing(true);
                }}
              >
                <Pencil aria-hidden="true" />
                {t("edit")}
              </DropdownMenuItem>
              <DropdownMenuItem
                variant="destructive"
                className="min-h-11"
                onSelect={() => {
                  keepFocus.current = true;
                  setConfirming(true);
                }}
              >
                <Trash2 aria-hidden="true" />
                {t("delete")}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        ) : null}
      </header>
      {post.group_name && post.group_slug ? (
        <Link
          href={`/network/groups/${post.group_slug}`}
          className="text-xs font-medium text-brand-text hover:underline"
        >
          {post.group_name}
        </Link>
      ) : null}
      {editing ? (
        <PostEditor post={post} onClose={() => setEditing(false)} />
      ) : (
        <>
          <p className="text-sm break-words whitespace-pre-wrap">{post.body}</p>
          <PostPhotos
            photos={post.photos ?? []}
            author={post.author.name ?? n("unknownMember")}
          />
        </>
      )}
      <footer className="flex flex-wrap items-center gap-1">
        <div
          role="group"
          aria-label={t("reactions.label")}
          className="flex flex-wrap items-center"
        >
          {REACTIONS.map((r) => {
            const Icon = ICONS[r];
            const count =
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
                {count > 0 ? <span className="text-xs">{count}</span> : null}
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
        {mine ? null : <ReportButton type="post" id={post.id} />}
      </footer>
      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title={t("deleteTitle")}
        description={t("deleteBody")}
        confirmLabel={t("delete")}
        pending={pending}
        onConfirm={() =>
          run(
            () => deletePost(post.id),
            () => {
              setConfirming(false);
              if (detail) router.replace("/network");
            },
            t("deleted"),
          )
        }
      />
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
