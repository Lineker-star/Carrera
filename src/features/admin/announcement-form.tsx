"use client";

import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { sendAnnouncement } from "@/server/actions/admin-mgmt";

const AUDIENCES = [
  "all",
  "learners",
  "job_seekers",
  "employers",
  "entrepreneurs",
] as const;

export function AnnouncementForm() {
  const t = useTranslations("admin.announce");
  const e = useTranslations("errors");
  const [pending, start] = useTransition();
  const [f, setF] = useState({
    titleEn: "",
    titleFr: "",
    bodyEn: "",
    bodyFr: "",
    link: "",
    audience: "all",
    city: "",
  });
  const set = (k: keyof typeof f) => (ev: { target: { value: string } }) =>
    setF((s) => ({ ...s, [k]: ev.target.value }));
  return (
    <form
      className="space-y-4 rounded-xl border bg-card p-4"
      onSubmit={(ev) => {
        ev.preventDefault();
        if (!window.confirm(t("confirm"))) return;
        start(async () => {
          const r = await sendAnnouncement(f);
          if (!r.ok)
            return void toast.error(
              e.has(r.error.code as never)
                ? e(r.error.code as never)
                : e("unknown"),
            );
          toast.success(t("sent", { count: r.data.recipients }));
          setF((s) => ({
            ...s,
            titleEn: "",
            titleFr: "",
            bodyEn: "",
            bodyFr: "",
          }));
        });
      }}
    >
      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-1">
          <Label htmlFor="a-te">{t("titleEn")}</Label>
          <Input
            id="a-te"
            value={f.titleEn}
            onChange={set("titleEn")}
            maxLength={120}
            required
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="a-tf">{t("titleFr")}</Label>
          <Input
            id="a-tf"
            value={f.titleFr}
            onChange={set("titleFr")}
            maxLength={120}
            required
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="a-be">{t("bodyEn")}</Label>
          <textarea
            id="a-be"
            value={f.bodyEn}
            onChange={set("bodyEn")}
            maxLength={500}
            rows={3}
            className="w-full rounded-lg border bg-background p-3 text-sm"
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="a-bf">{t("bodyFr")}</Label>
          <textarea
            id="a-bf"
            value={f.bodyFr}
            onChange={set("bodyFr")}
            maxLength={500}
            rows={3}
            className="w-full rounded-lg border bg-background p-3 text-sm"
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="a-link">{t("link")}</Label>
          <Input
            id="a-link"
            value={f.link}
            onChange={set("link")}
            placeholder="/courses"
            maxLength={200}
          />
          <p className="text-xs text-muted-foreground">{t("linkHelp")}</p>
        </div>
        <div className="space-y-1">
          <Label htmlFor="a-city">{t("city")}</Label>
          <Input
            id="a-city"
            value={f.city}
            onChange={set("city")}
            placeholder="Douala"
            maxLength={80}
          />
        </div>
        <div className="space-y-1 md:col-span-2">
          <Label htmlFor="a-aud">{t("audience")}</Label>
          <select
            id="a-aud"
            value={f.audience}
            onChange={set("audience")}
            className="min-h-11 w-full rounded-lg border bg-background px-3 text-sm"
          >
            {AUDIENCES.map((a) => (
              <option key={a} value={a}>
                {t(`aud.${a}`)}
              </option>
            ))}
          </select>
        </div>
      </div>
      <Button type="submit" className="min-h-11" disabled={pending}>
        {t("send")}
      </Button>
    </form>
  );
}
