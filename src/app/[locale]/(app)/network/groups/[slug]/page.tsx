import { ArrowLeft, Newspaper } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { EmptyState } from "@/components/brand/empty-state";
import { GroupOwnerTools, JoinButton } from "@/features/network/group-parts";
import { PostCard, PostComposer } from "@/features/network/post-parts";
import { Link } from "@/i18n/navigation";
import { requireOnboardedUser } from "@/server/auth/guards";
import { getFeed, listGroups } from "@/server/queries/network";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/network/groups/[slug]">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "network.groups" });
  return { title: t("title"), robots: { index: false } };
}

export default async function GroupPage({
  params,
}: PageProps<"/[locale]/network/groups/[slug]">) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const { user } = await requireOnboardedUser(`/network/groups/${slug}`);
  const groups = await listGroups();
  const group = groups.find((g) => g.slug === slug);
  if (!group) notFound();
  const [t, posts] = await Promise.all([
    getTranslations("network.groups"),
    getFeed("group", group.id),
  ]);
  return (
    <div className="space-y-4">
      <Link
        href="/network/groups"
        className="inline-flex min-h-11 items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        {t("back")}
      </Link>
      <header className="space-y-2">
        <h1 className="text-2xl font-bold break-words">{group.name}</h1>
        <p className="text-sm text-muted-foreground">{group.description}</p>
        <p className="text-xs text-muted-foreground">
          {t("members", { count: group.members })}
        </p>
        {group.owned ? (
          <GroupOwnerTools
            group={{
              id: group.id,
              name: group.name,
              description: group.description,
            }}
          />
        ) : (
          <JoinButton groupId={group.id} joined={group.joined} />
        )}
      </header>
      {group.joined ? (
        <PostComposer groupId={group.id} />
      ) : (
        <p className="text-sm text-muted-foreground">{t("joinToPost")}</p>
      )}
      {posts.length === 0 ? (
        <EmptyState
          icon={Newspaper}
          title={t("noPostsTitle")}
          description={t("noPostsBody")}
        />
      ) : (
        <ul className="grid gap-3 lg:grid-cols-2">
          {posts.map((p) => (
            <li key={p.id}>
              <PostCard post={p} mine={p.author_id === user.id} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
