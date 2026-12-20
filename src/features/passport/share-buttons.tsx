"use client";

import { Check, Copy, MessageCircle, Share2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function ShareButtons({ url, text }: { url: string; text: string }) {
  const t = useTranslations("passport.share");
  const [copied, setCopied] = useState(false);
  const enc = encodeURIComponent;
  const links = [
    {
      key: "whatsapp",
      href: `https://wa.me/?text=${enc(`${text} ${url}`)}`,
      icon: MessageCircle,
    },
    {
      key: "facebook",
      href: `https://www.facebook.com/sharer/sharer.php?u=${enc(url)}`,
      icon: Share2,
    },
    {
      key: "linkedin",
      href: `https://www.linkedin.com/sharing/share-offsite/?url=${enc(url)}`,
      icon: Share2,
    },
  ] as const;
  const cls = buttonVariants({ variant: "outline", size: "sm" });
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label={t("label")}>
      {links.map(({ key, href, icon: Icon }) => (
        <a
          key={key}
          href={href}
          target="_blank"
          rel="noreferrer noopener"
          className={cn(cls, "min-h-11")}
        >
          <Icon aria-hidden="true" />
          {t(key)}
        </a>
      ))}
      <button
        type="button"
        className={cn(cls, "min-h-11")}
        onClick={async () => {
          await navigator.clipboard.writeText(url);
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        }}
      >
        {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
        {copied ? t("copied") : t("copy")}
      </button>
    </div>
  );
}
