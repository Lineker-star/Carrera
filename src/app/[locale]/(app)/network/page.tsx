import { Newspaper } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { EmptyState } from "@/components/brand/empty-state";
import { PostCard, PostComposer } from "@/features/network/post-parts";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { requireOnboardedUser } from "@/server/auth/guards";
import { getFeed, listGroups } from "@/server/queries/network";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/network">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "network" });
  return { title: t("title"), robots: { index: false } };
}

export default async function NetworkFeedPage({
  params,
  searchParams,
}: PageProps<"/[locale]/network">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const { user } = await requireOnboardedUser("/network");
  const sp = await searchParams;
  const scope = sp.scope === "following" ? "following" : "all";
  const [t, posts, groups] = await Promise.all([
    getTranslations("network.feed"),
    getFeed(scope),
    listGroups(),
  ]);
  const mine = groups
    .filter((g) => g.joined)
    .map((g) => ({ id: g.id, name: g.name }));
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">{t("title")}</h1>
      <PostComposer groups={mine} />
      <div role="group" aria-label={t("scope")} className="flex gap-2">
        {(["all", "following"] as const).map((s) => (
          <Link
            key={s}
            href={s === "all" ? "/network" : "/network?scope=following"}
            aria-current={scope === s ? "page" : undefined}
            className={cn(
              "inline-flex min-h-11 items-center rounded-full border px-4 text-sm font-medium",
              scope === s
                ? "border-brand bg-brand/10 text-brand-text"
                : "text-muted-foreground",
            )}
          >
            {t(s === "all" ? "everyone" : "following")}
          </Link>
        ))}
      </div>
      {posts.length === 0 ? (
        <EmptyState
          icon={Newspaper}
          title={t(scope === "all" ? "emptyAllTitle" : "emptyFollowingTitle")}
          description={t(
            scope === "all" ? "emptyAllBody" : "emptyFollowingBody",
          )}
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
