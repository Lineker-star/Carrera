import { Inbox } from "lucide-react";
import type { Metadata } from "next";
import {
  getFormatter,
  getTranslations,
  setRequestLocale,
} from "next-intl/server";
import { EmptyState } from "@/components/brand/empty-state";
import { buttonVariants } from "@/components/ui/button";
import { SupportReplyForm } from "@/features/support/reply-form";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { requirePlatformRole } from "@/server/auth/guards";
import { listTickets } from "@/server/queries/support";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/admin/support">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "admin.support" });
  return { title: t("title"), robots: { index: false } };
}

export default async function AdminSupportPage({
  params,
  searchParams,
}: PageProps<"/[locale]/admin/support">) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requirePlatformRole(["admin", "moderator", "support"]);
  const open = (await searchParams).view !== "done";
  const [t, tt, format, tickets] = await Promise.all([
    getTranslations("admin.support"),
    getTranslations("help.form.topics"),
    getFormatter(),
    listTickets(open),
  ]);
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold sm:text-3xl">{t("title")}</h1>
        <p className="mt-1 text-muted-foreground">{t("subtitle")}</p>
      </div>
      <nav aria-label={t("views")} className="flex gap-2">
        {(["open", "done"] as const).map((v) => {
          const active = (v === "open") === open;
          return (
            <Link
              key={v}
              href={{ pathname: "/admin/support", query: { view: v } }}
              aria-current={active ? "page" : undefined}
              className={cn(
                buttonVariants({ variant: active ? "default" : "outline" }),
                "min-h-11 rounded-full",
              )}
            >
              {t(`view.${v}`)}
            </Link>
          );
        })}
      </nav>
      {tickets.length === 0 ? (
        <EmptyState
          icon={Inbox}
          title={open ? t("emptyTitle") : t("doneEmpty")}
          description={open ? t("emptyBody") : undefined}
        />
      ) : (
        <ul className="space-y-4">
          {tickets.map((k) => (
            <li key={k.id} className="space-y-3 rounded-2xl border bg-card p-4">
              <div>
                <h2 className="font-semibold">
                  {tt(k.topic)} · {k.name}
                </h2>
                <p className="flex flex-wrap gap-x-2 text-sm break-all text-muted-foreground">
                  <span>{k.email}</span>
                  <span>
                    {format.dateTime(new Date(k.created_at), {
                      dateStyle: "medium",
                      timeStyle: "short",
                    })}
                  </span>
                  {k.user_id ? (
                    <Link
                      href={`/admin/users/${k.user_id}`}
                      className="underline"
                    >
                      {t("member")}
                    </Link>
                  ) : (
                    <span>{t("visitor")}</span>
                  )}
                </p>
              </div>
              <p className="text-sm break-words whitespace-pre-line">
                {k.message}
              </p>
              {k.status === "open" ? (
                <SupportReplyForm id={k.id} />
              ) : (
                <div className="rounded-xl bg-muted p-3 text-sm">
                  <p className="font-medium">
                    {k.reply ? t("ourReply") : t("closedNoReply")}
                  </p>
                  {k.reply ? (
                    <p className="mt-1 whitespace-pre-line">{k.reply}</p>
                  ) : null}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
