import type { Metadata } from "next";
import {
  getFormatter,
  getTranslations,
  setRequestLocale,
} from "next-intl/server";
import { FlagToggle, NewFlag } from "@/features/admin/flag-toggle";
import { requirePlatformRole } from "@/server/auth/guards";
import { listFlags } from "@/server/queries/admin";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/admin/flags">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "admin.flags" });
  return { title: t("title"), robots: { index: false } };
}

export default async function AdminFlagsPage({
  params,
}: PageProps<"/[locale]/admin/flags">) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requirePlatformRole(["admin"]);
  const [t, format, flags] = await Promise.all([
    getTranslations("admin.flags"),
    getFormatter(),
    listFlags(),
  ]);
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">{t("title")}</h1>
        <p className="mt-1 text-muted-foreground">{t("subtitle")}</p>
      </div>
      <NewFlag />
      <ul className="divide-y rounded-xl border bg-card">
        {flags.map((f) => (
          <li
            key={f.key}
            className="flex flex-wrap items-center justify-between gap-3 p-4"
          >
            <div>
              <p className="font-mono text-sm font-semibold">{f.key}</p>
              <p className="text-xs text-muted-foreground">
                {t("updated", {
                  date: format.dateTime(new Date(f.updated_at), {
                    dateStyle: "medium",
                    timeStyle: "short",
                  }),
                })}
              </p>
            </div>
            {f.key === "payments_live" ? (
              <p className="max-w-xs text-xs text-muted-foreground">
                {t("paymentsManaged", {
                  state: f.enabled ? t("on") : t("off"),
                })}
              </p>
            ) : (
              <FlagToggle flagKey={f.key} enabled={f.enabled} />
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
