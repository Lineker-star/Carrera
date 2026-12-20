import type { Metadata } from "next";
import {
  getFormatter,
  getTranslations,
  setRequestLocale,
} from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { requirePlatformRole } from "@/server/auth/guards";
import { listAudit } from "@/server/queries/admin";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/admin/audit">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "admin.audit" });
  return { title: t("title"), robots: { index: false } };
}

export default async function AdminAuditPage({
  params,
  searchParams,
}: PageProps<"/[locale]/admin/audit">) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requirePlatformRole(["admin"]);
  const sp = await searchParams;
  const action = (typeof sp.action === "string" ? sp.action : "").slice(0, 60);
  const page = Math.max(
    0,
    Number(typeof sp.page === "string" ? sp.page : 0) || 0,
  );
  const [t, format, { rows, hasMore }] = await Promise.all([
    getTranslations("admin.audit"),
    getFormatter(),
    listAudit({ action: action || undefined, page }),
  ]);
  const qs = (p: number) => ({
    pathname: "/admin/audit" as const,
    query: { ...(action ? { action } : {}), page: String(p) },
  });
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">{t("title")}</h1>
        <p className="mt-1 text-muted-foreground">{t("subtitle")}</p>
      </div>
      <form role="search" className="flex flex-wrap items-end gap-2">
        <div className="min-w-56 space-y-1">
          <label htmlFor="aq" className="text-sm font-medium">
            {t("filter")}
          </label>
          <input
            id="aq"
            name="action"
            defaultValue={action}
            placeholder="user."
            maxLength={60}
            className="min-h-11 w-full rounded-lg border bg-background px-3 text-sm"
          />
        </div>
        <button
          type="submit"
          className="min-h-11 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground"
        >
          {t("apply")}
        </button>
      </form>
      {rows.length === 0 ? (
        <p className="rounded-xl border border-dashed p-6 text-sm text-muted-foreground">
          {t("empty")}
        </p>
      ) : (
        <ul className="divide-y rounded-xl border bg-card">
          {rows.map((r) => (
            <li key={r.id} className="space-y-1 p-4 text-sm">
              <p className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="font-mono font-semibold">{r.action}</span>
                <time
                  dateTime={r.created_at}
                  className="text-xs text-muted-foreground"
                >
                  {format.dateTime(new Date(r.created_at), {
                    dateStyle: "medium",
                    timeStyle: "medium",
                  })}
                </time>
              </p>
              <p className="text-muted-foreground">
                {t("by", { actor: r.actor_name ?? t("system") })} ·{" "}
                {r.target_type}
                {r.target_id ? ` ${r.target_id.slice(0, 8)}` : ""}
              </p>
              {r.after ? (
                <pre className="overflow-x-auto rounded bg-muted p-2 text-xs">
                  {JSON.stringify(r.after, null, 1).slice(0, 600)}
                </pre>
              ) : null}
            </li>
          ))}
        </ul>
      )}
      <nav aria-label={t("pagination")} className="flex gap-2">
        {page > 0 ? (
          <Link
            href={qs(page - 1)}
            className="inline-flex min-h-11 items-center rounded-lg border px-4 text-sm"
          >
            {t("newer")}
          </Link>
        ) : null}
        {hasMore ? (
          <Link
            href={qs(page + 1)}
            className="inline-flex min-h-11 items-center rounded-lg border px-4 text-sm"
          >
            {t("older")}
          </Link>
        ) : null}
      </nav>
    </div>
  );
}
