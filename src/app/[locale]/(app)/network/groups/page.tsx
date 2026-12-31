import { UsersRound } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { EmptyState } from "@/components/brand/empty-state";
import { GroupForm, JoinButton } from "@/features/network/group-parts";
import { Link } from "@/i18n/navigation";
import { requireOnboardedUser } from "@/server/auth/guards";
import { listGroups } from "@/server/queries/network";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/network/groups">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "network.groups" });
  return { title: t("title"), robots: { index: false } };
}

export default async function GroupsPage({
  params,
}: PageProps<"/[locale]/network/groups">) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requireOnboardedUser("/network/groups");
  const [t, groups] = await Promise.all([
    getTranslations("network.groups"),
    listGroups(),
  ]);
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">{t("title")}</h1>
      {groups.length === 0 ? (
        <EmptyState
          icon={UsersRound}
          title={t("emptyTitle")}
          description={t("emptyBody")}
        />
      ) : (
        <ul className="divide-y rounded-xl border bg-card">
          {groups.map((g) => (
            <li
              key={g.id}
              className="flex flex-wrap items-center justify-between gap-3 p-4"
            >
              <div className="min-w-0">
                <Link
                  href={`/network/groups/${g.slug}`}
                  className="font-semibold hover:underline"
                >
                  {g.name}
                </Link>
                <p className="line-clamp-2 text-sm text-muted-foreground">
                  {g.description}
                </p>
                <p className="text-xs text-muted-foreground">
                  {t("members", { count: g.members })}
                </p>
              </div>
              {g.owned ? (
                <span className="rounded-full bg-muted px-3 py-1 text-xs font-medium">
                  {t("owner")}
                </span>
              ) : (
                <JoinButton groupId={g.id} joined={g.joined} />
              )}
            </li>
          ))}
        </ul>
      )}
      <GroupForm />
    </div>
  );
}
