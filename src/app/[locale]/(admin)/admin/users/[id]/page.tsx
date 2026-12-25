import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  getFormatter,
  getTranslations,
  setRequestLocale,
} from "next-intl/server";
import { UserActions } from "@/features/admin/user-actions";
import { Link } from "@/i18n/navigation";
import { requirePlatformRole } from "@/server/auth/guards";
import { getUserDetail } from "@/server/queries/admin-mgmt";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/admin/users/[id]">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "admin.users" });
  return { title: t("detailTitle"), robots: { index: false } };
}

export default async function AdminUserPage({
  params,
}: PageProps<"/[locale]/admin/users/[id]">) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  const { roles } = await requirePlatformRole(["admin", "support"]);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [t, format, u] = await Promise.all([
    getTranslations("admin.users"),
    getFormatter(),
    getUserDetail(id),
  ]);
  if (!u) notFound();
  const date = (d: string | null) =>
    d
      ? format.dateTime(new Date(d), {
          dateStyle: "medium",
          timeStyle: "short",
        })
      : "—";
  const rows: [string, string][] = [
    [t("d.email"), u.email ?? "—"],
    [t("d.phone"), u.phone ? `+${u.phone}` : "—"],
    [t("d.city"), u.city ?? "—"],
    [t("d.language"), u.locale.toUpperCase()],
    [t("d.joined"), date(u.created_at)],
    [t("d.lastSignIn"), date(u.last_sign_in_at)],
    [t("d.profile"), `${u.completeness}%`],
    [t("d.openToWork"), u.open_to_work ? t("d.yes") : t("d.no")],
  ];
  return (
    <div className="space-y-6">
      <Link
        href="/admin/users"
        className="text-sm font-medium text-brand-text hover:underline"
      >
        ← {t("back")}
      </Link>
      <header className="space-y-1">
        <h1 className="flex flex-wrap items-center gap-2 text-3xl font-bold">
          {u.full_name || u.handle || u.id.slice(0, 8)}
          {u.suspended_at ? (
            <span className="rounded-full bg-destructive/10 px-2 py-0.5 text-sm font-medium text-destructive">
              {t("suspendedBadge")}
            </span>
          ) : null}
        </h1>
        {u.headline ? (
          <p className="text-muted-foreground">{u.headline}</p>
        ) : null}
        {u.handle ? (
          <Link
            href={`/u/${u.handle}`}
            className="text-sm text-brand-text hover:underline"
          >
            {t("publicProfile")}
          </Link>
        ) : null}
      </header>
      <dl className="grid gap-3 rounded-xl border bg-card p-4 sm:grid-cols-2">
        {rows.map(([k, v]) => (
          <div key={k}>
            <dt className="text-xs text-muted-foreground">{k}</dt>
            <dd className="font-medium break-words">{v}</dd>
          </div>
        ))}
      </dl>
      <section aria-labelledby="act-h" className="space-y-2">
        <h2 id="act-h" className="text-lg font-semibold">
          {t("activity")}
        </h2>
        <ul className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {(Object.keys(u.counts) as (keyof typeof u.counts)[]).map((k) => (
            <li key={k} className="rounded-xl border bg-card p-3">
              <span className="block text-2xl font-bold tabular-nums">
                {format.number(u.counts[k])}
              </span>
              <span className="text-xs text-muted-foreground">
                {t(`c.${k}`)}
              </span>
            </li>
          ))}
        </ul>
      </section>
      {u.personas.length || u.orgs.length ? (
        <section aria-labelledby="mem-h" className="space-y-2">
          <h2 id="mem-h" className="text-lg font-semibold">
            {t("memberships")}
          </h2>
          <ul className="space-y-1 text-sm">
            {u.personas.length ? (
              <li>
                {t("personas")}: {u.personas.join(", ")}
              </li>
            ) : null}
            {u.orgs.map((o) => (
              <li key={o.id}>
                {o.name} · {o.role} · {o.verification}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <UserActions
        userId={u.id}
        roles={u.roles}
        suspended={Boolean(u.suspended_at)}
        canManage={roles.includes("admin")}
      />
    </div>
  );
}
