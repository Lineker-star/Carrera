"use client";

import { ExternalLink, Loader2, Plus, Trash2 } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useRouter } from "@/i18n/navigation";
import {
  addExternalCertificate,
  removeExternalCertificate,
} from "@/server/actions/partners";

export type ExternalCert = {
  id: string;
  code: string;
  title: string;
  issued_on: string | null;
};

/** Certificates earned on ACADEXXA, declared by the user and verifiable on the issuer's own page. */
export function ExternalCertificates({
  rows,
  verifyUrl,
}: {
  rows: ExternalCert[];
  verifyUrl: string;
}) {
  const t = useTranslations("partners.certs");
  const format = useFormatter();
  const router = useRouter();
  const [pending, start] = useTransition();
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState("");
  const [title, setTitle] = useState("");
  const [date, setDate] = useState("");

  function submit(e: React.FormEvent) {
    e.preventDefault();
    start(async () => {
      const res = await addExternalCertificate({
        provider: "acadexxa",
        code,
        title,
        issued_on: date,
      });
      if (!res.ok) return void toast.error(t("error"));
      toast.success(t("added"));
      setCode("");
      setTitle("");
      setDate("");
      setOpen(false);
      router.refresh();
    });
  }

  return (
    <div className="space-y-3">
      {rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("empty")}</p>
      ) : (
        <ul className="divide-y rounded-2xl border bg-card">
          {rows.map((r) => (
            <li
              key={r.id}
              className="flex items-start justify-between gap-3 p-4"
            >
              <div className="min-w-0 space-y-0.5">
                <p className="font-medium">{r.title}</p>
                <p className="text-xs text-muted-foreground">
                  ACADEXXA · {r.code}
                  {r.issued_on
                    ? ` · ${format.dateTime(new Date(r.issued_on), { dateStyle: "medium" })}`
                    : ""}
                </p>
                <p className="text-xs text-muted-foreground">{t("declared")}</p>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <a
                  href={verifyUrl}
                  target="_blank"
                  rel="noopener"
                  className="inline-flex min-h-11 items-center gap-1 rounded-lg px-2 text-sm font-medium text-primary hover:underline"
                >
                  <ExternalLink className="size-4" aria-hidden="true" />
                  {t("verify")}
                </a>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-11"
                  aria-label={t("remove", { title: r.title })}
                  disabled={pending}
                  onClick={() =>
                    start(async () => {
                      const res = await removeExternalCertificate({ id: r.id });
                      if (!res.ok) return void toast.error(t("error"));
                      router.refresh();
                    })
                  }
                >
                  <Trash2 aria-hidden="true" />
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {open ? (
        <form
          onSubmit={submit}
          className="space-y-3 rounded-2xl border bg-card p-4"
        >
          <div className="space-y-1">
            <Label htmlFor="xc-title">{t("titleLabel")}</Label>
            <Input
              id="xc-title"
              required
              minLength={2}
              maxLength={160}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="min-h-11"
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="xc-code">{t("codeLabel")}</Label>
              <Input
                id="xc-code"
                required
                pattern="[A-Za-z0-9\-]{6,40}"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                className="min-h-11"
                placeholder="ACADEXXA-…"
                autoCapitalize="characters"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="xc-date">{t("dateLabel")}</Label>
              <Input
                id="xc-date"
                type="date"
                max={new Date().toISOString().slice(0, 10)}
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="min-h-11"
              />
            </div>
          </div>
          <p className="text-xs text-muted-foreground">{t("hint")}</p>
          <div className="flex gap-2">
            <Button type="submit" disabled={pending} className="min-h-11">
              {pending ? (
                <Loader2 className="animate-spin" aria-hidden="true" />
              ) : null}
              {t("save")}
            </Button>
            <Button
              type="button"
              variant="outline"
              className="min-h-11"
              onClick={() => setOpen(false)}
            >
              {t("cancel")}
            </Button>
          </div>
        </form>
      ) : (
        <Button
          type="button"
          variant="outline"
          className="min-h-11"
          onClick={() => setOpen(true)}
        >
          <Plus aria-hidden="true" />
          {t("add")}
        </Button>
      )}
    </div>
  );
}
