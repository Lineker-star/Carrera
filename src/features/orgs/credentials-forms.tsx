"use client";

import { Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useRouter } from "@/i18n/navigation";
import { issueAttestation, revokeCredential } from "@/server/actions/passport";

function useErrMsg() {
  const e = useTranslations("errors");
  return (code: string) =>
    e.has(code as never) ? e(code as never) : e("unknown");
}

export function AttestationForm({ orgId }: { orgId: string }) {
  const t = useTranslations("org.credentials");
  const err = useErrMsg();
  const router = useRouter();
  const [pending, start] = useTransition();
  const [handle, setHandle] = useState("");
  const [titleEn, setTitleEn] = useState("");
  const [titleFr, setTitleFr] = useState("");
  const [issued, setIssued] = useState<string | null>(null);
  return (
    <form
      className="space-y-3"
      onSubmit={(ev) => {
        ev.preventDefault();
        setIssued(null);
        start(async () => {
          const res = await issueAttestation({
            orgId,
            handle,
            titleEn,
            titleFr,
            skillIds: [],
          });
          if (!res.ok) return void toast.error(err(res.error.code));
          setIssued(res.data.code);
          setHandle("");
          setTitleEn("");
          setTitleFr("");
          router.refresh();
        });
      }}
    >
      <div className="space-y-1">
        <Label htmlFor="att-handle">{t("handle")}</Label>
        <Input
          id="att-handle"
          className="min-h-11"
          value={handle}
          onChange={(e) => setHandle(e.target.value.toLowerCase())}
          required
          autoComplete="off"
        />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <Label htmlFor="att-en">{t("titleEn")}</Label>
          <Input
            id="att-en"
            className="min-h-11"
            value={titleEn}
            onChange={(e) => setTitleEn(e.target.value)}
            required
            minLength={3}
            maxLength={140}
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="att-fr">{t("titleFr")}</Label>
          <Input
            id="att-fr"
            className="min-h-11"
            value={titleFr}
            onChange={(e) => setTitleFr(e.target.value)}
            required
            minLength={3}
            maxLength={140}
          />
        </div>
      </div>
      <Button type="submit" disabled={pending} className="min-h-11">
        {pending ? (
          <Loader2 className="animate-spin" aria-hidden="true" />
        ) : null}
        {t("issue")}
      </Button>
      {issued ? (
        <p role="status" className="rounded-md bg-brand/10 p-3 text-sm">
          {t("issued", { code: issued })}
        </p>
      ) : null}
    </form>
  );
}

export function RevokeForm({ code }: { code: string }) {
  const t = useTranslations("org.credentials");
  const err = useErrMsg();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [pending, start] = useTransition();
  if (!open) {
    return (
      <Button
        type="button"
        size="sm"
        variant="outline"
        className="min-h-11"
        onClick={() => setOpen(true)}
      >
        {t("revoke")}
      </Button>
    );
  }
  return (
    <form
      className="flex flex-wrap items-end gap-2"
      onSubmit={(ev) => {
        ev.preventDefault();
        start(async () => {
          const res = await revokeCredential({ code, reason });
          if (!res.ok) return void toast.error(err(res.error.code));
          router.refresh();
        });
      }}
    >
      <div className="space-y-1">
        <Label htmlFor={`rv-${code}`}>{t("reason")}</Label>
        <Input
          id={`rv-${code}`}
          className="min-h-11"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          required
          minLength={3}
          maxLength={300}
        />
      </div>
      <Button
        type="submit"
        variant="destructive"
        disabled={pending}
        className="min-h-11"
      >
        {t("confirmRevoke")}
      </Button>
      <Button
        type="button"
        variant="outline"
        className="min-h-11"
        onClick={() => setOpen(false)}
      >
        {t("cancel")}
      </Button>
    </form>
  );
}
