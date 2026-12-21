import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  getFormatter,
  getTranslations,
  setRequestLocale,
} from "next-intl/server";
import {
  CommentActions,
  CommentForm,
  PersonName,
  PostCard,
} from "@/features/network/post-parts";
import { Link } from "@/i18n/navigation";
import { requireOnboardedUser } from "@/server/auth/guards";
import { getPost } from "@/server/queries/network";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/network/posts/[id]">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "network.feed" });
  return { title: t("postTitle"), robots: { index: false } };
}

export default async function PostPage({
  params,
}: PageProps<"/[locale]/network/posts/[id]">) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  const { user } = await requireOnboardedUser(`/network/posts/${id}`);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [t, format, post] = await Promise.all([
    getTranslations("network.feed"),
    getFormatter(),
    getPost(id),
  ]);
  if (!post) notFound();
  return (
    <div className="space-y-4">
      <Link
        href="/network"
        className="inline-flex min-h-11 items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        {t("back")}
      </Link>
      <PostCard post={post} mine={post.author_id === user.id} detail />
      <section aria-labelledby="comments-h" className="space-y-3">
        <h2 id="comments-h" className="text-lg font-semibold">
          {t("commentsTitle")}
        </h2>
        {post.comment_list.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("noComments")}</p>
        ) : (
          <ul className="grid gap-3 lg:grid-cols-2">
            {post.comment_list.map((c) => (
              <li key={c.id} className="rounded-lg border bg-card p-3 text-sm">
                <div className="flex items-baseline justify-between gap-2">
                  <PersonName person={c.author} />
                  <time
                    dateTime={c.created_at}
                    className="text-xs text-muted-foreground"
                  >
                    {format.relativeTime(new Date(c.created_at))}
                  </time>
                </div>
                <p className="mt-1 break-words whitespace-pre-wrap">{c.body}</p>
                <CommentActions
                  postId={post.id}
                  commentId={c.id}
                  mine={c.author_id === user.id}
                />
              </li>
            ))}
          </ul>
        )}
        <CommentForm postId={post.id} />
      </section>
    </div>
  );
}
