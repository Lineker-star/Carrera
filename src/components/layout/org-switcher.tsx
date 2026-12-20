"use client";

import {
  Building2,
  Check,
  ChevronsUpDown,
  Plus,
  UserRound,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { VerifiedBadge } from "@/components/brand/verified-badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Link, usePathname } from "@/i18n/navigation";

export type SwitcherOrg = {
  id: string;
  name: string;
  slug: string;
  verified: boolean;
};

/** Personal ↔ organisation context switcher. */
export function OrgSwitcher({
  orgs,
  compact = false,
}: {
  orgs: SwitcherOrg[];
  compact?: boolean;
}) {
  const t = useTranslations("org.switcher");
  const pathname = usePathname();
  const match = /^\/org\/([^/]+)/.exec(pathname);
  const currentSlug = match && match[1] !== "new" ? match[1] : undefined;
  const current = orgs.find((o) => o.slug === currentSlug);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          className="h-10 w-full justify-between gap-2 px-3"
          aria-label={`${t("label")}: ${current ? current.name : t("personal")}`}
        >
          <span className="flex min-w-0 items-center gap-2">
            {current ? (
              <Building2 className="size-4 shrink-0" aria-hidden="true" />
            ) : (
              <UserRound className="size-4 shrink-0" aria-hidden="true" />
            )}
            <span className={compact ? "sr-only" : "truncate text-sm"}>
              {current ? current.name : t("personal")}
            </span>
          </span>
          <ChevronsUpDown
            className="size-4 shrink-0 opacity-60"
            aria-hidden="true"
          />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-64">
        <DropdownMenuLabel>{t("label")}</DropdownMenuLabel>
        <DropdownMenuItem asChild>
          <Link href="/settings" className="flex items-center gap-2">
            <UserRound className="size-4" aria-hidden="true" />
            {t("personal")}
            {!current ? (
              <Check className="ms-auto size-4" aria-hidden="true" />
            ) : null}
          </Link>
        </DropdownMenuItem>
        {orgs.length > 0 ? <DropdownMenuSeparator /> : null}
        {orgs.map((o) => (
          <DropdownMenuItem key={o.id} asChild>
            <Link href={`/org/${o.slug}`} className="flex items-center gap-2">
              <Building2 className="size-4" aria-hidden="true" />
              <span className="truncate">{o.name}</span>
              {o.verified ? (
                <VerifiedBadge iconOnly className="ms-auto" />
              ) : null}
              {o.slug === currentSlug ? (
                <Check className="ms-auto size-4" aria-hidden="true" />
              ) : null}
            </Link>
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/org/new" className="flex items-center gap-2">
            <Plus className="size-4" aria-hidden="true" />
            {t("create")}
          </Link>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
