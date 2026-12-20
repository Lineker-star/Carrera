"use client";

import { FileText } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { reviewVerification } from "@/server/actions/admin";

export type ReviewItem = {
  id: string;
  created_at: string;
  createdLabel: string;
  org: {
    id: string;
    name: string;
    slug: string;
    type: string;
    registration_number: string | null;
    city: string | null;
    website: string | null;
    email: string | null;
    phone: string | null;
  } | null;
  files: { name: string; url: string | null }[];
};

export function ReviewCard({ item }: { item: ReviewItem }) {
  const t = useTranslations("admin.orgs");
  const te = useTranslations("errors");
  const [pending, start] = useTransition();
  const [rejecting, setRejecting] = useState(false);
  const [notes, setNotes] = useState("");
  const [done, setDone] = useState<null | "approved" | "rejected">(null);
  const org = item.org;

  function submit(approve: boolean) {
    if (!approve && notes.trim().length === 0) {
      toast.error(te("notes_required"));
      return;
    }
    start(async () => {
      const res = await reviewVerification({
        requestId: item.id,
        approve,
        notes: notes.trim() || undefined,
      });
      if (res.ok) {
        setDone(approve ? "approved" : "rejected");
        toast.success(t(approve ? "approved" : "rejected"));
      } else {
        toast.error(
          te.has(res.error.code) ? te(res.error.code) : te("unknown"),
        );
      }
    });
  }

  if (done) {
    return (
      <li className="rounded-xl border bg-card p-4 text-sm" role="status">
        {org?.name}: {t(done)}
      </li>
    );
  }

  return (
    <li className="space-y-3 rounded-xl border bg-card p-4">
      <div>
        <h2 className="text-lg font-semibold">{org?.name}</h2>
        <p className="text-sm text-muted-foreground">
          {t("submitted", { date: item.createdLabel })}
        </p>
      </div>
      <dl className="grid gap-2 text-sm sm:grid-cols-2">
        <Detail label={t("registration")} value={org?.registration_number} />
        <Detail label={t("city")} value={org?.city} />
        <Detail label={t("website")} value={org?.website} />
        <Detail label={t("email")} value={org?.email} />
        <Detail label={t("phone")} value={org?.phone} />
      </dl>
      <div>
        <p className="text-sm font-medium">{t("documents")}</p>
        <ul className="mt-1 space-y-1">
          {item.files.map((f) => (
            <li key={f.name}>
              {f.url ? (
                <a
                  href={f.url}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="inline-flex min-h-11 items-center gap-2 text-sm underline"
                >
                  <FileText className="size-4" aria-hidden="true" />
                  {f.name}
                </a>
              ) : (
                <span className="text-sm text-muted-foreground">{f.name}</span>
              )}
            </li>
          ))}
        </ul>
      </div>
      {rejecting ? (
        <div className="space-y-2">
          <Label htmlFor={`notes-${item.id}`}>{t("notes")}</Label>
          <Textarea
            id={`notes-${item.id}`}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            maxLength={1000}
            rows={3}
          />
          <p className="text-xs text-muted-foreground">{t("notesHelp")}</p>
        </div>
      ) : null}
      <div className="flex flex-wrap gap-2">
        {rejecting ? (
          <>
            <Button
              variant="destructive"
              disabled={pending}
              onClick={() => submit(false)}
            >
              {t("confirmReject")}
            </Button>
            <Button
              variant="outline"
              disabled={pending}
              onClick={() => setRejecting(false)}
            >
              {t("cancel")}
            </Button>
          </>
        ) : (
          <>
            <Button disabled={pending} onClick={() => submit(true)}>
              {t("approve")}
            </Button>
            <Button
              variant="outline"
              disabled={pending}
              onClick={() => setRejecting(true)}
            >
              {t("reject")}
            </Button>
          </>
        )}
      </div>
    </li>
  );
}

function Detail({ label, value }: { label: string; value?: string | null }) {
  return (
    <div>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="break-words">{value || "—"}</dd>
    </div>
  );
}
