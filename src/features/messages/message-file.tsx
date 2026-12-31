"use client";

import { FileText } from "lucide-react";
import Image from "next/image";
import { useFormatter, useTranslations } from "next-intl";
import type { ChatMessage } from "@/server/queries/messages";

/** File size in KB or MB, in the reader's language. */
export function formatSize(
  format: ReturnType<typeof useFormatter>,
  bytes: number,
) {
  const mb = bytes >= 1024 * 1024;
  return format.number(bytes / (mb ? 1024 * 1024 : 1024), {
    style: "unit",
    unit: mb ? "megabyte" : "kilobyte",
    maximumFractionDigits: mb ? 1 : 0,
  });
}

/** The attachment of a message. The link checks access again and expires after a minute. */
export function MessageFile({ message: m }: { message: ChatMessage }) {
  const t = useTranslations("messages");
  const format = useFormatter();
  const name = m.file_name ?? "";
  const href = `/api/messages/files/${m.id}`;
  if (m.file_mime?.startsWith("image/"))
    return (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={t("openImage", { name })}
        className="my-1 block"
      >
        <Image
          src={href}
          alt=""
          width={240}
          height={180}
          unoptimized
          className="h-45 w-60 rounded-lg bg-background/40 object-contain"
        />
      </a>
    );
  return (
    <a
      href={href}
      title={t("download", { name })}
      className="my-1 flex min-h-11 items-center gap-2 underline-offset-2 hover:underline"
    >
      <FileText className="size-5 shrink-0" aria-hidden="true" />
      <span className="min-w-0 flex-1 break-all">{name}</span>
      {m.file_size ? (
        <span className="shrink-0 text-xs">
          {formatSize(format, m.file_size)}
        </span>
      ) : null}
    </a>
  );
}
