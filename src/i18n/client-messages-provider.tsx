import { NextIntlClientProvider } from "next-intl";
import { getMessages } from "next-intl/server";
import type { ReactNode } from "react";
import { fullClientMessages, scopedClientMessages } from "./client-messages";

/**
 * Adds client-side strings below the root provider. `full` is for the signed-in/admin/org/auth areas;
 * public pages list only the namespaces their client widgets use.
 */
export async function ClientMessages({
  children,
  full,
  ns = [],
}: {
  children: ReactNode;
  full?: boolean;
  ns?: readonly string[];
}) {
  const all = (await getMessages()) as Record<string, unknown>;
  return (
    <NextIntlClientProvider
      messages={full ? fullClientMessages(all) : scopedClientMessages(all, ns)}
    >
      {children}
    </NextIntlClientProvider>
  );
}
