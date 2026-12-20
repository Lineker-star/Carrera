import type { Metadata } from "next";
import {
  getFormatter,
  getTranslations,
  setRequestLocale,
} from "next-intl/server";
import {
  InviteForm,
  InviteRow,
  MemberActions,
} from "@/features/orgs/org-forms";
import { requireUser } from "@/server/auth/guards";
import { getOrgContext, listInvites, listMembers } from "@/server/queries/orgs";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/org/[slug]/members">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "org.members" });
  return { title: t("title") };
}

export default async function MembersPage({
  params,
}: PageProps<"/[locale]/org/[slug]/members">) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const user = await requireUser(`/org/${slug}/members`);
  const { org, role } = await getOrgContext(slug, user.id);
  const [t, format] = await Promise.all([
    getTranslations("org.members"),
    getFormatter(),
  ]);
  const canManage = role === "owner" || role === "admin";
  const [members, invites] = await Promise.all([
    listMembers(org.id),
    canManage ? listInvites(org.id) : Promise.resolve([]),
  ]);

  return (
    <div className="space-y-8">
      <section aria-labelledby="roster-h" className="space-y-3">
        <h2 id="roster-h" className="text-lg font-semibold">
          {t("title")}
        </h2>
        <ul className="divide-y rounded-xl border bg-card">
          {members.map((m) => (
            <li
              key={m.user_id}
              className="flex flex-wrap items-center justify-between gap-3 p-4"
            >
              <div className="min-w-0">
                <p className="truncate font-medium">
                  {m.display_name}
                  {m.user_id === user.id ? (
                    <span className="ms-2 text-xs font-normal text-muted-foreground">
                      ({t("you")})
                    </span>
                  ) : null}
                </p>
                {m.contact ? (
                  <p className="truncate text-sm text-muted-foreground">
                    {m.contact}
                  </p>
                ) : null}
              </div>
              <MemberActions
                orgId={org.id}
                userId={m.user_id}
                role={m.role}
                isSelf={m.user_id === user.id}
                canManage={canManage}
                isOwnerViewer={role === "owner"}
              />
            </li>
          ))}
        </ul>
      </section>

      {canManage ? (
        <>
          <section
            aria-labelledby="invite-h"
            className="space-y-3 rounded-xl border bg-card p-5"
          >
            <h2 id="invite-h" className="text-lg font-semibold">
              {t("inviteTitle")}
            </h2>
            <p className="text-sm text-muted-foreground">{t("inviteHelp")}</p>
            <InviteForm orgId={org.id} isOwner={role === "owner"} />
          </section>

          <section aria-labelledby="pending-h" className="space-y-3">
            <h2 id="pending-h" className="text-lg font-semibold">
              {t("pending")}
            </h2>
            {invites.length === 0 ? (
              <p className="rounded-xl border border-dashed p-4 text-sm text-muted-foreground">
                {t("noPending")}
              </p>
            ) : (
              <ul className="divide-y rounded-xl border bg-card">
                {invites.map((i) => (
                  <li
                    key={i.id}
                    className="flex flex-wrap items-center justify-between gap-3 p-4"
                  >
                    <div>
                      <p className="font-medium">{i.email ?? i.phone}</p>
                      <p className="text-sm text-muted-foreground">
                        {t(`roles.${i.role}`)} ·{" "}
                        {t("expires", {
                          date: format.dateTime(new Date(i.expires_at), {
                            dateStyle: "medium",
                          }),
                        })}
                      </p>
                    </div>
                    <InviteRow inviteId={i.id} token={i.token} />
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      ) : null}
    </div>
  );
}
