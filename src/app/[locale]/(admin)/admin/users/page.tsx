import type { Metadata } from "next";
import {
  getFormatter,
  getTranslations,
  setRequestLocale,
} from "next-intl/server";
import { UserActions } from "@/features/admin/user-actions";
import { requirePlatformRole } from "@/server/auth/guards";
import { findUsers } from "@/server/queries/admin";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/admin/users">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "admin.users" });
  return { title: t("title"), robots: { index: false } };
}

export default async function AdminUsersPage({
  params,
  searchParams,
}: PageProps<"/[locale]/admin/users">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const { roles } = await requirePlatformRole(["admin", "support"]);
  const sp = await searchParams;
  const q = (typeof sp.q === "string" ? sp.q : "").slice(0, 80);
  const [t, format, users] = await Promise.all([
    getTranslations("admin.users"),
    getFormatter(),
    findUsers(q),
  ]);
  const isAdmin = roles.includes("admin");
  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold">{t("title")}</h1>
      <form role="search" className="flex flex-wrap items-end gap-2">
        <div className="min-w-64 flex-1 space-y-1">
          <label htmlFor="uq" className="text-sm font-medium">
            {t("search")}
          </label>
          <input
            id="uq"
            name="q"
            defaultValue={q}
            maxLength={80}
            className="min-h-11 w-full rounded-lg border bg-background px-3 text-sm"
          />
        </div>
        <button
          type="submit"
          className="min-h-11 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground"
        >
          {t("searchButton")}
        </button>
      </form>
      {users.length === 0 ? (
        <p className="rounded-xl border border-dashed p-6 text-sm text-muted-foreground">
          {t("empty")}
        </p>
      ) : (
        <ul className="space-y-3">
          {users.map((u) => (
            <li key={u.id} className="space-y-1 rounded-xl border bg-card p-4">
              <p className="flex flex-wrap items-center gap-2 font-semibold">
                {u.full_name || u.handle || u.id.slice(0, 8)}
                {u.suspended_at ? (
                  <span className="rounded-full bg-destructive/10 px-2 py-0.5 text-xs text-destructive">
                    {t("suspendedBadge")}
                  </span>
                ) : null}
                {u.roles.map((r) => (
                  <span
                    key={r}
                    className="rounded-full bg-highlight px-2 py-0.5 text-xs text-highlight-foreground"
                  >
                    {t(`role.${r as "admin"}`)}
                  </span>
                ))}
              </p>
              <p className="text-sm text-muted-foreground">
                {[u.email, u.phone && `+${u.phone}`, u.city]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
              <p className="text-xs text-muted-foreground">
                {t("joined", {
                  date: format.dateTime(new Date(u.created_at), {
                    dateStyle: "medium",
                  }),
                })}
              </p>
              <UserActions
                userId={u.id}
                roles={u.roles}
                suspended={Boolean(u.suspended_at)}
                canManage={isAdmin}
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
