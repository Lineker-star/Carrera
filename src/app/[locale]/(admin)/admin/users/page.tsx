import type { Metadata } from "next";
import {
  getFormatter,
  getTranslations,
  setRequestLocale,
} from "next-intl/server";
import { UserActions } from "@/features/admin/user-actions";
import { Link } from "@/i18n/navigation";
import { requirePlatformRole } from "@/server/auth/guards";
import {
  listUsers,
  USER_FILTERS,
  USERS_PAGE,
  type UserFilter,
} from "@/server/queries/admin-mgmt";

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
  const one = (v: string | string[] | undefined) =>
    Array.isArray(v) ? v[0] : v;
  const q = (one(sp.q) ?? "").slice(0, 80);
  const rawFilter = one(sp.filter) ?? "all";
  const filter: UserFilter = (USER_FILTERS as readonly string[]).includes(
    rawFilter,
  )
    ? (rawFilter as UserFilter)
    : "all";
  const page = Math.max(1, Math.min(Number(one(sp.page)) || 1, 1000));
  const [t, format, { rows: users, total }] = await Promise.all([
    getTranslations("admin.users"),
    getFormatter(),
    listUsers(q, filter, page),
  ]);
  const isAdmin = roles.includes("admin");
  const pages = Math.max(1, Math.ceil(total / USERS_PAGE));
  const href = (over: Record<string, string | number>) => {
    const p = new URLSearchParams({
      q,
      filter,
      page: String(page),
      ...Object.fromEntries(
        Object.entries(over).map(([k, v]) => [k, String(v)]),
      ),
    });
    if (!p.get("q")) p.delete("q");
    return `/admin/users?${p.toString()}`;
  };
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="text-3xl font-bold">{t("title")}</h1>
        <p className="text-sm text-muted-foreground">
          {t("count", { count: format.number(total) })}
        </p>
      </div>
      <form role="search" className="flex flex-wrap items-end gap-2">
        <input type="hidden" name="filter" value={filter} />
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
      <nav aria-label={t("filters")} className="flex flex-wrap gap-2">
        {USER_FILTERS.map((f) => (
          <Link
            key={f}
            href={href({ filter: f, page: 1 })}
            aria-current={filter === f ? "page" : undefined}
            className={`min-h-11 rounded-full border px-4 py-2 text-sm font-medium ${filter === f ? "border-brand bg-brand text-brand-foreground" : "hover:bg-muted"}`}
          >
            {t(`filter.${f}`)}
          </Link>
        ))}
      </nav>
      {users.length === 0 ? (
        <p className="rounded-xl border border-dashed p-6 text-sm text-muted-foreground">
          {t("empty")}
        </p>
      ) : (
        <ul className="space-y-3">
          {users.map((u) => (
            <li key={u.id} className="space-y-1 rounded-xl border bg-card p-4">
              <p className="flex flex-wrap items-center gap-2 font-semibold">
                <Link href={`/admin/users/${u.id}`} className="hover:underline">
                  {u.full_name || u.handle || u.id.slice(0, 8)}
                </Link>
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
                {" · "}
                {u.last_sign_in_at
                  ? t("lastSeen", {
                      date: format.dateTime(new Date(u.last_sign_in_at), {
                        dateStyle: "medium",
                      }),
                    })
                  : t("neverSignedIn")}
                {" · "}
                {t("profileDone", { pct: u.completeness })}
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
      {pages > 1 ? (
        <nav
          aria-label={t("pages")}
          className="flex items-center justify-between gap-2"
        >
          {page > 1 ? (
            <Link
              href={href({ page: page - 1 })}
              className="min-h-11 rounded-lg border px-4 py-2 text-sm hover:bg-muted"
            >
              {t("prev")}
            </Link>
          ) : (
            <span />
          )}
          <span className="text-sm text-muted-foreground">
            {t("pageOf", { page, pages })}
          </span>
          {page < pages ? (
            <Link
              href={href({ page: page + 1 })}
              className="min-h-11 rounded-lg border px-4 py-2 text-sm hover:bg-muted"
            >
              {t("next")}
            </Link>
          ) : (
            <span />
          )}
        </nav>
      ) : null}
    </div>
  );
}
