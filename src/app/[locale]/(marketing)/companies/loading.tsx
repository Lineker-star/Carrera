import { getTranslations } from "next-intl/server";
import { Skeleton } from "@/components/ui/skeleton";

export default async function Loading() {
  const t = await getTranslations("errorPage");
  return (
    <div
      role="status"
      aria-live="polite"
      className="mx-auto max-w-4xl space-y-4 px-4 py-8 md:py-12"
    >
      <span className="sr-only">{t("loading")}</span>
      <Skeleton className="h-9 w-1/3" />
      <Skeleton className="h-11 w-full" />
      <Skeleton className="h-24 w-full" />
      <Skeleton className="h-24 w-full" />
      <Skeleton className="h-24 w-full" />
    </div>
  );
}
