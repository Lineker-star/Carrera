"use client";

import { ChevronLeft } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { Logo } from "@/components/brand/logo";
import { Link, usePathname, useRouter } from "@/i18n/navigation";
import { isNestedPath, parentPath, sectionOf } from "@/lib/mobile-route";

/**
 * Native-style app bar (phones only): section pages show the logo and a large title,
 * deeper pages show a back arrow. Back pops history, or goes to the parent when the page was opened directly.
 */
export function MobileBar({ extra }: { extra?: ReactNode }) {
  const t = useTranslations("shell");
  const pathname = usePathname();
  const router = useRouter();
  const section = sectionOf(pathname);
  const nested = isNestedPath(pathname);
  const title = section
    ? t(
        section === "dashboard"
          ? "home"
          : section === "settings"
            ? "me"
            : section,
      )
    : "";
  if (nested) {
    return (
      <div className="flex min-w-0 items-center gap-1 lg:hidden">
        <button
          type="button"
          aria-label={t("back")}
          onClick={() => {
            navigator.vibrate?.(6);
            if (window.history.length > 1) router.back();
            else router.push(parentPath(pathname));
          }}
          className="-ms-2 grid size-11 shrink-0 place-items-center rounded-full active:bg-muted"
        >
          <ChevronLeft className="size-6 rtl:rotate-180" aria-hidden="true" />
        </button>
        <span className="truncate text-base font-bold">{title}</span>
      </div>
    );
  }
  return (
    <div className="flex min-w-0 items-center gap-2 lg:hidden">
      <Link href="/dashboard" aria-label="Carreraa" className="shrink-0">
        <Logo size={28} />
      </Link>
      <span className="truncate text-lg font-extrabold">{title}</span>
      {extra}
    </div>
  );
}
