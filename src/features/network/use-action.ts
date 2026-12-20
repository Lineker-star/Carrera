"use client";

import { useTranslations } from "next-intl";
import { useCallback, useTransition } from "react";
import { toast } from "sonner";
import { useRouter } from "@/i18n/navigation";
import type { ActionResult } from "@/lib/result";

/** Runs a server action, toasts a translated error on failure and refreshes the page on success. */
export function useAction() {
  const e = useTranslations("errors");
  const router = useRouter();
  const [pending, start] = useTransition();
  const run = useCallback(
    <T>(
      fn: () => Promise<ActionResult<T>>,
      onOk?: (data: T) => void,
      successMessage?: string,
    ) =>
      start(async () => {
        const res = await fn();
        if (!res.ok) {
          toast.error(
            e.has(res.error.code as never)
              ? e(res.error.code as never)
              : e("unknown"),
          );
          return;
        }
        if (successMessage) toast.success(successMessage);
        onOk?.(res.data);
        router.refresh();
      }),
    [e, router],
  );
  return { pending, run };
}
