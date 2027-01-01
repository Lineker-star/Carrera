"use client";

import { Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useRouter } from "@/i18n/navigation";
import { uploadFile } from "@/lib/upload-client";
import {
  analyzeCv,
  applyCvToPassport,
  deleteCvAnalysis,
} from "@/server/actions/ai";

function useErr() {
  const e = useTranslations("errors");
  return (code: string) =>
    e.has(code as never) ? e(code as never) : e("unknown");
}

export function CvUploadForm({ disabled }: { disabled: boolean }) {
  const t = useTranslations("assistant.cv");
  const err = useErr();
  const router = useRouter();
  const [pending, start] = useTransition();
  const [name, setName] = useState("");
  return (
    <form
      className="space-y-3 rounded-xl border bg-card p-4"
      onSubmit={(ev) => {
        ev.preventDefault();
        const file = new FormData(ev.currentTarget).get("file");
        if (!(file instanceof File)) return;
        start(async () => {
          const up = await uploadFile("cv", file, { sub: "tmp" });
          if (!up.ok) return void toast.error(err(up.error.code));
          const res = await analyzeCv(up.data);
          if (!res.ok) return void toast.error(err(res.error.code));
          toast.success(t("done"));
          router.push(`/assistant/cv/${res.data.id}`);
        });
      }}
    >
      <div className="space-y-1">
        <Label htmlFor="cv-file">{t("file")}</Label>
        <Input
          id="cv-file"
          name="file"
          type="file"
          required
          disabled={disabled || pending}
          accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          className="min-h-11"
          onChange={(e) => setName(e.target.files?.[0]?.name ?? "")}
        />
        <p className="text-xs text-muted-foreground">{t("fileHint")}</p>
      </div>
      <Button
        type="submit"
        className="min-h-11"
        disabled={disabled || pending || !name}
      >
        {pending ? (
          <Loader2 className="animate-spin" aria-hidden="true" />
        ) : null}
        {pending ? t("analyzing") : t("analyze")}
      </Button>
      <p className="text-xs text-muted-foreground">{t("privacy")}</p>
    </form>
  );
}

export function ApplyCvButton({
  id,
  applied,
}: {
  id: string;
  applied: boolean;
}) {
  const t = useTranslations("assistant.cv");
  const err = useErr();
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <Button
      type="button"
      className="min-h-11"
      disabled={pending}
      variant={applied ? "outline" : "default"}
      onClick={() =>
        start(async () => {
          const res = await applyCvToPassport(id);
          if (!res.ok) return void toast.error(err(res.error.code));
          toast.success(
            t("applied", {
              skills: res.data.skills,
              experiences: res.data.experiences,
              education: res.data.education,
            }),
          );
          router.refresh();
        })
      }
    >
      {pending ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
      {applied ? t("applyAgain") : t("apply")}
    </Button>
  );
}

export function DeleteCvButton({ id }: { id: string }) {
  const t = useTranslations("assistant.cv");
  const err = useErr();
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <Button
      type="button"
      variant="ghost"
      className="min-h-11"
      disabled={pending}
      onClick={() => {
        if (!window.confirm(t("deleteConfirm"))) return;
        start(async () => {
          const res = await deleteCvAnalysis(id);
          if (!res.ok) return void toast.error(err(res.error.code));
          toast.success(t("deleted"));
          router.push("/assistant/cv");
        });
      }}
    >
      {t("delete")}
    </Button>
  );
}
